"use client";

import React, { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, PlayerRosterItem, PlayerStatus, SlotAssignment } from "@/lib/api";
import { FORMATIONS, DEFAULT_FORMATION_ID, FormationSlot } from "@/lib/formations";
import { TacticalPitch, inferTacticalRole, inferFormationName } from "@/components/squad/tactical-pitch";
import { AddPlayerModal } from "@/components/modals/add-player-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TacticalLoader } from "@/components/tactical-loader";
import Link from "next/link";
import { AlertCircle, RefreshCw, UserPlus, ArrowRight, Play } from "lucide-react";
import { cn } from "@/lib/utils";

const SQUAD_STORAGE_KEY_PREFIX = "meshmat:squad-layout:";

interface SavedLayoutStorage {
  formationId: string;
  formationName?: string;
  slotAssignments: SlotAssignment[];
  timestamp?: number;
}

function getSavedLayoutFromStorage(tId: string): SavedLayoutStorage | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(`${SQUAD_STORAGE_KEY_PREFIX}${tId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.slotAssignments) && parsed.slotAssignments.length > 0) {
      return parsed;
    }
  } catch (err) {
    console.error("Failed to read squad layout from localStorage", err);
  }
  return null;
}

export default function SquadPage() {
  const { session } = useAuth();
  const currentTeamId = session?.team?.id || "team_demo";

  const [roster, setRoster] = useState<PlayerRosterItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Formation and pitch coordinates state
  const [formationId, setFormationId] = useState<string>(DEFAULT_FORMATION_ID);
  const [formationName, setFormationName] = useState<string>(
    FORMATIONS[DEFAULT_FORMATION_ID]?.name || "4-4-2 Flat"
  );
  const [placedSlots, setPlacedSlots] = useState<FormationSlot[]>(() =>
    FORMATIONS[DEFAULT_FORMATION_ID].slots.map((s) => ({ ...s }))
  );

  // Pitch assignments: slotId -> PlayerRosterItem
  const [pitchAssignments, setPitchAssignments] = useState<Record<string, PlayerRosterItem>>({});
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);

  // Add player modal state
  const [addModalOpen, setAddModalOpen] = useState(false);

  // Armband Dock Drag/Assign State
  const [activeArmbandRole, setActiveArmbandRole] = useState<"captain" | "vice_captain" | null>(null);

  const currentCaptain = useMemo(
    () => roster.find((p) => p.leadershipRole === "captain"),
    [roster]
  );
  const currentViceCaptain = useMemo(
    () => roster.find((p) => p.leadershipRole === "vice_captain"),
    [roster]
  );

  const handleAssignArmband = useCallback(
    async (playerId: string, role: "captain" | "vice_captain") => {
      setActiveArmbandRole(null);
      const targetPlayer = roster.find((p) => p.id === playerId);
      if (!targetPlayer) return;

      // Optimistic update across roster
      setRoster((prev) =>
        prev.map((p) => {
          if (p.id === playerId) {
            return { ...p, leadershipRole: role };
          }
          if (p.leadershipRole === role) {
            return { ...p, leadershipRole: "none" };
          }
          return p;
        })
      );

      // Optimistic update across pitch assignments
      setPitchAssignments((prev) => {
        const next = { ...prev };
        for (const [sId, p] of Object.entries(next)) {
          if (p.id === playerId) {
            next[sId] = { ...p, leadershipRole: role };
          } else if (p.leadershipRole === role) {
            next[sId] = { ...p, leadershipRole: "none" };
          }
        }
        return next;
      });

      // Persist to backend and re-materialize SYNERGIZES_WITH graph aura
      try {
        await api.updatePlayer(playerId, { leadershipRole: role });
      } catch (err) {
        console.warn("Leadership role graph persist note:", err);
      }
    },
    [roster]
  );

  // Track latest state in ref to avoid stale closures in saving
  const teamIdRef = useRef(currentTeamId);
  teamIdRef.current = currentTeamId;

  // Save tactical layout to localStorage immediately and sync to backend Relate graph
  const persistSquadLayout = useCallback(
    (
      tId: string,
      fId: string,
      fName: string,
      slots: FormationSlot[],
      assignments: Record<string, PlayerRosterItem>
    ) => {
      const slotAssignments: SlotAssignment[] = slots.map((s) => ({
        slotId: s.id,
        playerId: assignments[s.id]?.id || "",
        x: s.x,
        y: s.y,
        label: s.label,
      }));

      const storageData: SavedLayoutStorage = {
        formationId: fId,
        formationName: fName,
        slotAssignments,
        timestamp: Date.now(),
      };

      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(`${SQUAD_STORAGE_KEY_PREFIX}${tId}`, JSON.stringify(storageData));
        } catch (e) {
          console.error("Failed to save squad layout to localStorage", e);
        }
      }

      // Sync to Relate graph backend asynchronously
      setSyncing(true);
      api
        .saveSquadLayout({
          teamId: tId,
          formation: fName || fId,
          slotAssignments,
        })
        .catch((err) => {
          console.warn("Backend squad layout sync warning (saved locally):", err?.message);
        })
        .finally(() => {
          setSyncing(false);
        });
    },
    []
  );

  const fetchSquadData = async (targetTeamId: string) => {
    setLoading(true);
    setError(null);
    try {
      // Fetch full squad (roster + graph-persisted layout)
      const res = await api.getSquad(targetTeamId);
      const fetchedRoster = res.roster || [];
      setRoster(fetchedRoster);

      // 1. Priority A: Hydrate immediately from localStorage BEFORE falling back to 4-4-2
      const localLayout = getSavedLayoutFromStorage(targetTeamId);
      if (localLayout && localLayout.slotAssignments && localLayout.slotAssignments.length > 0) {
        const restoredSlots: FormationSlot[] = localLayout.slotAssignments.map((sa) => ({
          id: sa.slotId,
          label: sa.label || "POS",
          role: inferTacticalRole(sa.x, sa.y).role,
          x: sa.x,
          y: sa.y,
        }));

        const restoredAssignments: Record<string, PlayerRosterItem> = {};
        for (const sa of localLayout.slotAssignments) {
          if (sa.playerId) {
            const p = fetchedRoster.find((ply) => ply.id === sa.playerId);
            if (p) {
              restoredAssignments[sa.slotId] = p;
            }
          }
        }

        const restoredFId = localLayout.formationId || DEFAULT_FORMATION_ID;
        const restoredFName =
          localLayout.formationName || FORMATIONS[restoredFId]?.name || restoredFId;

        setPlacedSlots(restoredSlots);
        setFormationId(restoredFId);
        setFormationName(restoredFName);
        setPitchAssignments(restoredAssignments);
        setLoading(false);
        return;
      }

      // 2. Priority B: Hydrate from Relate graph backend if present
      if (res.slotAssignments && res.slotAssignments.length > 0) {
        const restoredSlots: FormationSlot[] = res.slotAssignments.map((sa) => ({
          id: sa.slotId,
          label: sa.label || "POS",
          role: inferTacticalRole(sa.x, sa.y).role,
          x: sa.x,
          y: sa.y,
        }));

        const restoredAssignments: Record<string, PlayerRosterItem> = {};
        for (const sa of res.slotAssignments) {
          if (sa.playerId) {
            const p = fetchedRoster.find((ply) => ply.id === sa.playerId);
            if (p) {
              restoredAssignments[sa.slotId] = p;
            }
          }
        }

        const restoredFId = res.formation || DEFAULT_FORMATION_ID;
        const restoredFName = FORMATIONS[restoredFId]?.name || restoredFId;

        setPlacedSlots(restoredSlots);
        setFormationId(restoredFId);
        setFormationName(restoredFName);
        setPitchAssignments(restoredAssignments);

        // Mirror to localStorage
        persistSquadLayout(targetTeamId, restoredFId, restoredFName, restoredSlots, restoredAssignments);
        setLoading(false);
        return;
      }

      // 3. Priority C: Default 4-4-2 fallback only when no local or backend layout exists
      const defaultSlots = FORMATIONS[DEFAULT_FORMATION_ID].slots.map((s) => ({ ...s }));
      const initialMap: Record<string, PlayerRosterItem> = {};
      const unassigned = [...fetchedRoster];

      for (const slot of defaultSlots) {
        const matchIdx = unassigned.findIndex((p) => {
          if (slot.label === "GK" && p.position.includes("GK")) return true;
          if (slot.label === "CB" && p.position === "CB") return true;
          if (slot.label === "LB" && (p.position === "LB" || p.position === "LWB")) return true;
          if (slot.label === "RB" && (p.position === "RB" || p.position === "RWB")) return true;
          if (slot.label === "LM" && (p.position === "LM" || p.position === "LW")) return true;
          if (slot.label === "RM" && (p.position === "RM" || p.position === "RW")) return true;
          if (slot.label === "CM" && (p.position === "CM" || p.position === "DM" || p.position === "AM")) return true;
          if (slot.label === "ST" && (p.position === "ST" || p.position === "CF")) return true;
          return false;
        });

        if (matchIdx !== -1) {
          initialMap[slot.id] = unassigned[matchIdx];
          unassigned.splice(matchIdx, 1);
        } else if (unassigned.length > 0) {
          const starterIdx = unassigned.findIndex((p) => p.status === "starter");
          const idx = starterIdx !== -1 ? starterIdx : 0;
          initialMap[slot.id] = unassigned[idx];
          unassigned.splice(idx, 1);
        }
      }

      setPlacedSlots(defaultSlots);
      setFormationId(DEFAULT_FORMATION_ID);
      setFormationName(FORMATIONS[DEFAULT_FORMATION_ID].name);
      setPitchAssignments(initialMap);

      // Persist the initial layout immediately so subsequent navigations preserve it
      persistSquadLayout(
        targetTeamId,
        DEFAULT_FORMATION_ID,
        FORMATIONS[DEFAULT_FORMATION_ID].name,
        defaultSlots,
        initialMap
      );
    } catch (err: any) {
      setError(err.message || "Failed to load squad from Relate graph.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSquadData(currentTeamId);
  }, [currentTeamId]);

  const canManageRoster = session?.member?.role
    ? ["owner", "coach", "captain", "vice_captain"].includes(session.member.role.toLowerCase() as any)
    : false;

  // Handle formation preset selection (e.g. 4-3-3, 3-5-2, 4-2-3-1, etc.)
  const handleFormationSelect = (newFormationId: string, newSlots: FormationSlot[]) => {
    const fName = FORMATIONS[newFormationId]?.name || newFormationId;
    setFormationId(newFormationId);
    setFormationName(fName);
    setPlacedSlots(newSlots);

    // Adapt existing pitch assignments to new formation slots
    const nextAssignments: Record<string, PlayerRosterItem> = {};
    const unassigned = [...roster];

    // Preserve players whose slot IDs match directly
    for (const slot of newSlots) {
      if (pitchAssignments[slot.id]) {
        nextAssignments[slot.id] = pitchAssignments[slot.id];
        const idx = unassigned.findIndex((p) => p.id === pitchAssignments[slot.id].id);
        if (idx !== -1) unassigned.splice(idx, 1);
      }
    }

    // For any unassigned slots in the new formation, map remaining fielded players
    const remainingAssigned = Object.values(pitchAssignments).filter(
      (p) => !Object.values(nextAssignments).some((np) => np.id === p.id)
    );
    for (const slot of newSlots) {
      if (!nextAssignments[slot.id] && remainingAssigned.length > 0) {
        nextAssignments[slot.id] = remainingAssigned.shift()!;
      }
    }

    setPitchAssignments(nextAssignments);
    persistSquadLayout(currentTeamId, newFormationId, fName, newSlots, nextAssignments);
  };

  // Handle free-form drag coordinate change of pitch slots
  const handleSlotsChange = (newSlots: FormationSlot[], newFormationName: string) => {
    setPlacedSlots(newSlots);
    setFormationName(newFormationName);
    persistSquadLayout(currentTeamId, formationId, newFormationName, newSlots, pitchAssignments);
  };

  // Assign player to slot
  const handleAssignPlayerToSlot = (slotId: string, player: PlayerRosterItem) => {
    setPitchAssignments((prev) => {
      const next = { ...prev };
      for (const [sId, p] of Object.entries(next)) {
        if (p.id === player.id) {
          delete next[sId];
        }
      }
      next[slotId] = player;
      persistSquadLayout(currentTeamId, formationId, formationName, placedSlots, next);
      return next;
    });
    setSelectedSlotId(null);
  };

  // Create new player and assign to slot
  const handleCreateAndAssignPlayer = async (
    slotId: string,
    playerData: {
      name: string;
      number: number;
      position: string;
      status: PlayerStatus;
      preferredFoot?: "Right" | "Left" | "Both";
      canAlsoPlay?: string[];
      avatarUrl?: string;
      strengths?: string[];
      weaknesses?: string[];
    }
  ) => {
    const res = await api.addPlayer({
      name: playerData.name,
      number: playerData.number,
      position: playerData.position,
      status: playerData.status,
      playing: true,
      teamId: currentTeamId,
      preferredFoot: playerData.preferredFoot,
      canAlsoPlay: playerData.canAlsoPlay,
      avatarUrl: playerData.avatarUrl,
      strengths: playerData.strengths,
      weaknesses: playerData.weaknesses,
    });
    const createdPlayer: PlayerRosterItem = {
      ...res.player,
      preferredFoot: playerData.preferredFoot || "Right",
      canAlsoPlay: playerData.canAlsoPlay || [],
      avatarUrl: playerData.avatarUrl,
      strengths: playerData.strengths,
      weaknesses: playerData.weaknesses,
    };
    setRoster((prev) => [...prev, createdPlayer]);
    handleAssignPlayerToSlot(slotId, createdPlayer);
  };

  // Swap two slots on pitch
  const handleSwapSlots = (sourceSlotId: string, targetSlotId: string) => {
    setPitchAssignments((prev) => {
      const next = { ...prev };
      const sourcePlayer = next[sourceSlotId];
      const targetPlayer = next[targetSlotId];

      if (sourcePlayer && targetPlayer) {
        next[sourceSlotId] = targetPlayer;
        next[targetSlotId] = sourcePlayer;
      } else if (sourcePlayer) {
        next[targetSlotId] = sourcePlayer;
        delete next[sourceSlotId];
      }
      persistSquadLayout(currentTeamId, formationId, formationName, placedSlots, next);
      return next;
    });
  };

  // Remove player from pitch to bench
  const handleRemovePlayerFromSlot = (slotId: string) => {
    setPitchAssignments((prev) => {
      const next = { ...prev };
      delete next[slotId];
      persistSquadLayout(currentTeamId, formationId, formationName, placedSlots, next);
      return next;
    });
  };

  // Auto-fill open slots from squad roster
  const handleAutoFill = () => {
    setPitchAssignments((prev) => {
      const next = { ...prev };
      const assignedIds = new Set(Object.values(next).map((p) => p.id));
      const available = roster.filter((p) => !assignedIds.has(p.id));

      for (const slot of placedSlots) {
        if (!next[slot.id] && available.length > 0) {
          const matchIdx = available.findIndex((p) => p.position.includes(slot.label));
          const idx = matchIdx !== -1 ? matchIdx : 0;
          next[slot.id] = available[idx];
          available.splice(idx, 1);
        }
      }
      persistSquadLayout(currentTeamId, formationId, formationName, placedSlots, next);
      return next;
    });
  };

  // Clear all pitch assignments
  const handleClearPitch = () => {
    setPitchAssignments({});
    setSelectedSlotId(null);
    persistSquadLayout(currentTeamId, formationId, formationName, placedSlots, {});
  };

  // Inline update player profile
  const handleUpdatePlayer = (updatedPlayer: PlayerRosterItem) => {
    setRoster((prev) =>
      prev.map((p) => (p.id === updatedPlayer.id ? { ...p, ...updatedPlayer } : p))
    );
    setPitchAssignments((prev) => {
      const next = { ...prev };
      for (const [slotId, p] of Object.entries(next)) {
        if (p.id === updatedPlayer.id) {
          next[slotId] = { ...p, ...updatedPlayer };
        }
      }
      persistSquadLayout(currentTeamId, formationId, formationName, placedSlots, next);
      return next;
    });
  };

  // Delete player from roster & pitch
  const handleDeletePlayer = (playerId: string) => {
    setRoster((prev) => prev.filter((p) => p.id !== playerId));
    setPitchAssignments((prev) => {
      const next = { ...prev };
      for (const [slotId, p] of Object.entries(next)) {
        if (p.id === playerId) {
          delete next[slotId];
        }
      }
      persistSquadLayout(currentTeamId, formationId, formationName, placedSlots, next);
      return next;
    });
  };

  if (loading) {
    return (
      <div className="relative w-full h-[calc(100vh-68px)] flex flex-col p-3 sm:p-4">
        <TacticalLoader isLoading={loading} label="Loading Squad Roster & Pitch Coordinates..." />
        {/* Full-bleed stadium backdrop */}
        <div
          className="fixed inset-0 -z-10 bg-cover bg-center bg-no-repeat pointer-events-none"
          style={{ backgroundImage: "url('/images/football_sta.jpg')" }}
          aria-hidden="true"
        >
          <img
            src="/images/football_sta.jpg"
            alt="Stadium backdrop"
            className="absolute inset-0 w-full h-full object-cover object-center -z-20"
          />
          <div className="absolute inset-0 bg-slate-950/45" />
          <div className="absolute inset-0 [background:radial-gradient(ellipse_at_center,transparent_35%,rgba(2,6,23,0.7)_100%)]" />
        </div>
        <div className="w-full flex items-center justify-between py-2">
          <Skeleton className="h-10 w-64 rounded-xl" />
          <Skeleton className="h-10 w-32 rounded-xl" />
        </div>
        <Skeleton className="flex-1 w-full rounded-3xl mt-2" />
      </div>
    );
  }

  return (
    <div className="relative w-full max-w-[1440px] mx-auto min-h-[calc(100dvh-4.5rem)] lg:h-[calc(100dvh-4.5rem)] lg:overflow-hidden overflow-y-auto flex flex-col p-3 sm:p-4 lg:p-5 pt-3 gap-3">
      <TacticalLoader
        isLoading={syncing}
        delayMs={200}
        label="Syncing Tactical Layout with Relate Graph..."
      />
      {/* FULL-PAGE STADIUM BACKDROP: Fixed full-bleed behind /squad */}
      <div
        className="fixed inset-0 -z-10 bg-cover bg-center bg-no-repeat pointer-events-none"
        style={{ backgroundImage: "url('/images/football_sta.jpg')" }}
        aria-hidden="true"
      >
        <img
          src="/images/football_sta.jpg"
          alt="Stadium backdrop"
          className="absolute inset-0 w-full h-full object-cover object-center -z-20"
        />
        {/* Tuned overlay vignette: bg-slate-950/45 with soft edge gradient so stadium arch, crowd & sky are clearly visible */}
        <div className="absolute inset-0 bg-slate-950/45" />
        <div className="absolute inset-0 [background:radial-gradient(ellipse_at_center,transparent_35%,rgba(2,6,23,0.7)_100%)]" />
      </div>

      {/* COMPACT FLOATING TOP HUD STRIP */}
      <div className="shrink-0 flex items-center justify-between gap-3 px-3 py-1.5 rounded-2xl border border-white/15 bg-slate-950/80 backdrop-blur-xl shadow-lg">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-400 to-primary flex items-center justify-center text-slate-950 font-black text-xs shadow-md">
            M
          </div>
          <div className="flex items-center gap-2">
            <h1 className="text-sm sm:text-base font-black tracking-tight text-white">
              Tactical Squad Board
            </h1>
            <Badge variant="primary" size="sm">
              {session?.team?.name || "Apex FC"}
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* SIMULATE PLAY CTA BUTTON */}
          <Link href="/simulate">
            <Button
              variant="primary"
              size="sm"
              className="gap-1.5 text-xs font-black h-7 px-3 bg-gradient-to-r from-emerald-500 via-emerald-400 to-amber-400 text-slate-950 border border-amber-300 shadow-[0_0_15px_rgba(16,185,129,0.4)] hover:shadow-[0_0_22px_rgba(251,191,36,0.6)] hover:scale-105 transition-all"
            >
              <Play className="w-3.5 h-3.5 fill-slate-950 text-slate-950" />
              <span>Simulate Play</span>
            </Button>
          </Link>

          {canManageRoster && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAddModalOpen(true)}
              className="gap-1.5 text-xs font-bold h-7 px-2.5 border-white/20 hover:border-amber-400"
            >
              <UserPlus className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Add Player</span>
            </Button>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={() => fetchSquadData(currentTeamId)}
            className="gap-1 text-xs text-muted hover:text-white h-7 px-2"
            title="Sync graph roster & layout"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sync</span>
          </Button>
        </div>
      </div>

      {/* Auth / Error Warning (if any) */}
      {(!session?.team || error?.includes("401") || error?.toLowerCase().includes("session") || error?.toLowerCase().includes("auth")) ? (
        <div className="shrink-0 p-3 rounded-2xl border border-amber-400/50 bg-amber-950/40 text-foreground flex items-center justify-between gap-3 shadow-lg backdrop-blur-xl">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="text-xs text-amber-300 font-medium">
              Team session inactive. Join with team code or demo to manage squad.
            </div>
          </div>
          <Link href="/">
            <Button variant="primary" size="sm" className="gap-1 text-xs font-bold h-7 px-2.5">
              <span>Try Demo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>
      ) : error ? (
        <div className="shrink-0 p-2.5 rounded-xl border border-bad/30 bg-bad/10 text-bad text-xs flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => fetchSquadData(currentTeamId)} className="text-xs h-7 font-bold">
            Retry
          </Button>
        </div>
      ) : null}

      {/* TACTILE DRAGGABLE ARMBAND DOCK (Captain C & Vice-Captain VC) */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-1.5 rounded-2xl border border-white/15 bg-slate-950/85 backdrop-blur-xl shadow-lg">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
          <span className="text-xs font-black uppercase tracking-wider text-white">
            Leadership Armband Dock
          </span>
          <span className="text-[11px] text-muted hidden md:inline font-medium">
            Drag C or VC armband onto any fielded player token, or tap to assign
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Captain (Gold C) Draggable Token */}
          <div
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData("application/json", JSON.stringify({ type: "armband", role: "captain" }));
              e.dataTransfer.effectAllowed = "copyMove";
            }}
            onClick={() => setActiveArmbandRole((prev) => (prev === "captain" ? null : "captain"))}
            className={cn(
              "group flex items-center gap-2 px-2.5 py-1 rounded-xl border cursor-grab active:cursor-grabbing transition-all select-none shadow-md",
              "bg-gradient-to-r from-amber-500/20 via-yellow-500/10 to-amber-600/20 border-amber-400/50 hover:border-amber-300 hover:scale-105",
              activeArmbandRole === "captain" ? "ring-2 ring-amber-400 border-amber-300 bg-amber-400/30 scale-105" : ""
            )}
            title="Drag onto fielded player or click then tap player"
          >
            <div className="w-6 h-6 rounded-full bg-gradient-to-br from-amber-300 via-amber-400 to-yellow-600 text-slate-950 font-black text-xs flex items-center justify-center shadow-[0_0_12px_rgba(251,191,36,0.8)] border border-amber-200">
              C
            </div>
            <div className="flex flex-col">
              <span className="text-[9px] font-black uppercase tracking-wider text-amber-300 leading-tight">
                Captain
              </span>
              <span className="text-[11px] font-bold text-white max-w-[110px] truncate leading-tight">
                {currentCaptain ? currentCaptain.name : "Unassigned"}
              </span>
            </div>
          </div>

          {/* Vice-Captain (Silver VC) Draggable Token */}
          <div
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData("application/json", JSON.stringify({ type: "armband", role: "vice_captain" }));
              e.dataTransfer.effectAllowed = "copyMove";
            }}
            onClick={() => setActiveArmbandRole((prev) => (prev === "vice_captain" ? null : "vice_captain"))}
            className={cn(
              "group flex items-center gap-2 px-2.5 py-1 rounded-xl border cursor-grab active:cursor-grabbing transition-all select-none shadow-md",
              "bg-gradient-to-r from-slate-300/15 via-slate-400/10 to-slate-200/15 border-slate-300/40 hover:border-white hover:scale-105",
              activeArmbandRole === "vice_captain" ? "ring-2 ring-slate-200 border-white bg-slate-300/30 scale-105" : ""
            )}
            title="Drag onto fielded player or click then tap player"
          >
            <div className="w-6 h-6 rounded-full bg-gradient-to-br from-white via-slate-200 to-slate-400 text-slate-950 font-black text-[10px] flex items-center justify-center shadow-[0_0_12px_rgba(226,232,240,0.8)] border border-white">
              VC
            </div>
            <div className="flex flex-col">
              <span className="text-[9px] font-black uppercase tracking-wider text-slate-300 leading-tight">
                Vice-Captain
              </span>
              <span className="text-[11px] font-bold text-white max-w-[110px] truncate leading-tight">
                {currentViceCaptain ? currentViceCaptain.name : "Unassigned"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Tap-to-Assign Armband Active Banner */}
      {activeArmbandRole && (
        <div className="shrink-0 px-3.5 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/60 text-amber-200 text-xs font-bold flex items-center justify-between shadow-lg animate-in fade-in-0">
          <span>
            👉 Tap any fielded player token on the pitch to assign the{" "}
            <strong>{activeArmbandRole === "captain" ? "Captain (C)" : "Vice-Captain (VC)"}</strong> armband.
          </span>
          <button
            onClick={() => setActiveArmbandRole(null)}
            className="text-[10px] uppercase font-black text-amber-300 hover:text-white px-2 py-0.5 rounded bg-slate-950/80 border border-amber-400/40 hover:border-white transition-colors"
          >
            Cancel
          </button>
        </div>
      )}

      {/* ZERO-SCROLL TACTICAL PITCH HERO CANVAS FRAMED BY /images/football_sta.jpg WITH DOCKED BENCH STRIP */}
      <div className="flex-1 min-h-0 w-full">
        <TacticalPitch
          roster={roster}
          pitchAssignments={pitchAssignments}
          selectedSlotId={selectedSlotId}
          formationId={formationId}
          placedSlots={placedSlots}
          dynamicFormationName={formationName}
          onFormationSelect={handleFormationSelect}
          onSlotsChange={handleSlotsChange}
          onFormationChange={(name) => setFormationName(name)}
          onSelectSlot={setSelectedSlotId}
          onAssignPlayerToSlot={handleAssignPlayerToSlot}
          onSwapSlots={handleSwapSlots}
          onRemovePlayerFromSlot={handleRemovePlayerFromSlot}
          onAutoFill={handleAutoFill}
          onClearPitch={handleClearPitch}
          onCreateAndAssignPlayer={handleCreateAndAssignPlayer}
          onOpenAddPlayerModal={() => setAddModalOpen(true)}
          onUpdatePlayer={handleUpdatePlayer}
          onDeletePlayer={handleDeletePlayer}
          onAssignArmband={handleAssignArmband}
          activeArmbandAssignRole={activeArmbandRole}
        />
      </div>

      {/* Add Player Modal */}
      <AddPlayerModal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onPlayerAdded={(newPlayer) => {
          setRoster((prev) => [...prev, newPlayer]);
        }}
      />
    </div>
  );
}
