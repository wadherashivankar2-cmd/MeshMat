"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, PlayerRosterItem, PlayerStatus } from "@/lib/api";
import { FORMATIONS, DEFAULT_FORMATION_ID } from "@/lib/formations";
import { TacticalPitch } from "@/components/squad/tactical-pitch";
import { AddPlayerModal } from "@/components/modals/add-player-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { AlertCircle, RefreshCw, Sparkles, UserPlus, ArrowRight, Shield } from "lucide-react";

export default function SquadPage() {
  const { session } = useAuth();
  const [roster, setRoster] = useState<PlayerRosterItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Pitch assignments: slotId -> PlayerRosterItem
  const [pitchAssignments, setPitchAssignments] = useState<Record<string, PlayerRosterItem>>({});
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);

  // Add player modal state
  const [addModalOpen, setAddModalOpen] = useState(false);

  const fetchRoster = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getRoster();
      setRoster(res.roster);

      // Auto-assign starters to default 4-4-2 slots initially
      const defaultSlots = FORMATIONS[DEFAULT_FORMATION_ID].slots;
      const initialMap: Record<string, PlayerRosterItem> = {};

      // Match positions intelligently
      const unassigned = [...res.roster];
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
      setPitchAssignments(initialMap);
    } catch (err: any) {
      setError(err.message || "Failed to load squad roster from Relate graph.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRoster();
  }, []);

  const canManageRoster = session?.member?.role
    ? ["owner", "coach", "captain", "vice_captain"].includes(session.member.role.toLowerCase() as any)
    : false;

  // Drag and drop assignment
  const handleAssignPlayerToSlot = (slotId: string, player: PlayerRosterItem) => {
    setPitchAssignments((prev) => {
      const next = { ...prev };
      // If player was already in another slot, clear that slot
      for (const [sId, p] of Object.entries(next)) {
        if (p.id === player.id) {
          delete next[sId];
        }
      }
      next[slotId] = player;
      return next;
    });
    setSelectedSlotId(null);
  };

  // Create new player and immediately assign to slot
  const handleCreateAndAssignPlayer = async (
    slotId: string,
    playerData: {
      name: string;
      number: number;
      position: string;
      status: PlayerStatus;
      preferredFoot?: "Right" | "Left" | "Both";
      canAlsoPlay?: string[];
    }
  ) => {
    const res = await api.addPlayer({
      name: playerData.name,
      number: playerData.number,
      position: playerData.position,
      status: playerData.status,
      playing: true,
      teamId: session?.team?.id,
      preferredFoot: playerData.preferredFoot,
      canAlsoPlay: playerData.canAlsoPlay,
    });
    const createdPlayer: PlayerRosterItem = {
      ...res.player,
      preferredFoot: playerData.preferredFoot || "Right",
      canAlsoPlay: playerData.canAlsoPlay || [],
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
      return next;
    });
  };

  // Remove player from pitch to bench
  const handleRemovePlayerFromSlot = (slotId: string) => {
    setPitchAssignments((prev) => {
      const next = { ...prev };
      delete next[slotId];
      return next;
    });
  };

  // Auto-fill open slots from squad roster
  const handleAutoFill = () => {
    setPitchAssignments((prev) => {
      const next = { ...prev };
      const assignedIds = new Set(Object.values(next).map((p) => p.id));
      const available = roster.filter((p) => !assignedIds.has(p.id));

      const defaultSlots = FORMATIONS[DEFAULT_FORMATION_ID].slots;
      for (const slot of defaultSlots) {
        if (!next[slot.id] && available.length > 0) {
          const matchIdx = available.findIndex((p) => p.position.includes(slot.label));
          const idx = matchIdx !== -1 ? matchIdx : 0;
          next[slot.id] = available[idx];
          available.splice(idx, 1);
        }
      }
      return next;
    });
  };

  // Clear all pitch assignments
  const handleClearPitch = () => {
    setPitchAssignments({});
    setSelectedSlotId(null);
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
      return next;
    });
  };

  if (loading) {
    return (
      <div className="relative w-full h-[calc(100vh-68px)] flex flex-col p-3 sm:p-4">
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
    <div className="relative w-full h-[calc(100vh-68px)] lg:overflow-hidden overflow-y-auto flex flex-col p-2 sm:p-3 lg:p-3.5 gap-2">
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
            onClick={fetchRoster}
            className="gap-1 text-xs text-muted hover:text-white h-7 px-2"
            title="Sync graph roster"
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
          <Button variant="outline" size="sm" onClick={fetchRoster} className="text-xs h-7 font-bold">
            Retry
          </Button>
        </div>
      ) : null}

      {/* ZERO-SCROLL TACTICAL PITCH HERO CANVAS FRAMED BY /images/football_sta.jpg WITH DOCKED BENCH STRIP */}
      <div className="flex-1 min-h-0 w-full">
        <TacticalPitch
          roster={roster}
          pitchAssignments={pitchAssignments}
          selectedSlotId={selectedSlotId}
          onSelectSlot={setSelectedSlotId}
          onAssignPlayerToSlot={handleAssignPlayerToSlot}
          onSwapSlots={handleSwapSlots}
          onRemovePlayerFromSlot={handleRemovePlayerFromSlot}
          onAutoFill={handleAutoFill}
          onClearPitch={handleClearPitch}
          onCreateAndAssignPlayer={handleCreateAndAssignPlayer}
          onOpenAddPlayerModal={() => setAddModalOpen(true)}
          onUpdatePlayer={handleUpdatePlayer}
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
