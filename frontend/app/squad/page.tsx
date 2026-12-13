"use client";

import React, { useEffect, useLayoutEffect, useState, useCallback, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { api, AvailabilityStatus, PlayerRosterItem, PlayerStatus, SlotAssignment } from "@/lib/api";
import { FORMATIONS, DEFAULT_FORMATION_ID, FormationSlot } from "@/lib/formations";
import {
  getFormatConfig,
  getFormatFormationById,
  getFormatFormations,
  MATCH_FORMATS,
  normalizeMatchFormat,
  type MatchFormat,
} from "@/lib/formats";
import { getFormatSeedSquad } from "@/lib/simulate/format-engine";
import { TacticalPitch, inferTacticalRole, inferFormationName } from "@/components/squad/tactical-pitch";
import { useAppStore } from "@/lib/app-store";
import { SAMPLE_NEUTRAL_XI, SAMPLE_BENCH_RESERVES } from "@/lib/neutral-squad";
import { InitialsAvatar, isGeneratedAvatarUrl } from "@/components/avatars/initials-avatar";
import { PitchPatternSvg } from "@/components/avatars/pitch-pattern";
import { getStoredSquad, setStoredSquad, clearStoredSquad, normalizePlayer, isOldNeutralPlayer, setStoredArmbands } from "@/lib/v2-store";
import dynamic from "next/dynamic";
import { computeSquadOverview } from "@/lib/engine";
import { buildOptimalXIFromRoster, recommendBestFormation } from "@/lib/squad/formation-recommender";
const ModalSpinner = () => (
  <div
    role="status"
    aria-label="Loading dialog"
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 pointer-events-none"
  >
    <div className="w-6 h-6 rounded-full border-2 border-emerald-400 border-t-transparent animate-spin" />
    <span className="sr-only">Loading dialog...</span>
  </div>
);

const AddPlayerModal = dynamic(
  () => import("@/components/modals/add-player-modal").then((m) => m.AddPlayerModal),
  { ssr: false, loading: () => <ModalSpinner /> }
);
const TeamHubDrawer = dynamic(
  () => import("@/components/team/team-hub-drawer").then((m) => m.TeamHubDrawer),
  { ssr: false }
);
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PitchBoardSkeleton } from "@/components/ui/skeleton";
import { TacticalLoader } from "@/components/tactical-loader";
import Link from "next/link";
import { AlertCircle, RefreshCw, UserPlus, ArrowRight, Play, Sparkles, Trash2, Layers, ArrowDownToLine, RotateCcw, Printer, Wand2, MessageSquare, MessageCircle, Download } from "lucide-react";
import { downloadSquadReceipt } from "@/lib/receipt";
import { exportLineupCardPng, type LineupCardPlayer } from "@/lib/lineup-card-export";
import {
  buildWhatsAppLineupShareUrl,
  resolveShareJoinCode,
  type WhatsAppLineupStarter,
} from "@/lib/whatsapp-share";
import { cn } from "@/lib/utils";
import type { GravityCloneItem } from "@/components/fx/gravity-overlay";
import type { AutoBuildCursorTarget } from "@/components/fx/auto-build-cursors";
import { prefersReducedMotion } from "@/components/fx/reduced-motion";

const GravityOverlay = dynamic(
  () => import("@/components/fx/gravity-overlay").then((m) => m.GravityOverlay),
  { ssr: false }
);
const AutoBuildCursors = dynamic(
  () => import("@/components/fx/auto-build-cursors").then((m) => m.AutoBuildCursors),
  { ssr: false }
);
const ClickMomentum = dynamic(
  () => import("@/components/fx/click-momentum").then((m) => m.ClickMomentum),
  { ssr: true }
);
const BenchClickMomentum = dynamic(
  () => import("@/components/fx/click-momentum").then((m) => m.BenchClickMomentum),
  { ssr: false }
);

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
    return null;
  }
  return null;
}

function getPositionGroup(pos: string): "gk" | "def" | "mid" | "fwd" {
  const p = pos.toUpperCase();
  if (p.includes("GK")) return "gk";
  if (["CB", "LCB", "RCB", "LB", "RB", "WB", "LWB", "RWB"].some((k) => p.includes(k))) return "def";
  if (["DM", "LDM", "RDM", "CM", "LCM", "RCM", "AM", "CAM", "LAM", "RAM", "LM", "RM"].some((k) => p.includes(k))) return "mid";
  return "fwd";
}

function mapPlayersToSlotsByPosition(
  slots: FormationSlot[],
  players: PlayerRosterItem[]
): Record<string, PlayerRosterItem> {
  const result: Record<string, PlayerRosterItem> = {};
  const remaining = [...players];

  const takeMatch = (predicate: (p: PlayerRosterItem) => boolean): PlayerRosterItem | null => {
    const idx = remaining.findIndex(predicate);
    if (idx === -1) return null;
    const [picked] = remaining.splice(idx, 1);
    return picked;
  };

  // Pass 1: Exact position or secondary position match
  for (const slot of slots) {
    const sl = slot.label.toUpperCase();
    const match = takeMatch((p) => {
      const pos = p.position.toUpperCase();
      if (pos === sl) return true;
      if (sl === "CB" && (pos === "LCB" || pos === "RCB" || pos === "CB")) return true;
      if (sl === "ST" && (pos === "LST" || pos === "RST" || pos === "CF" || pos === "ST")) return true;
      if (sl === "CM" && (pos === "LCM" || pos === "RCM" || pos === "CM")) return true;
      if (sl === "DM" && (pos === "LDM" || pos === "RDM" || pos === "DM" || pos === "CDM")) return true;
      if (sl === "CAM" || sl === "AM") {
        if (pos === "AM" || pos === "CAM" || pos === "LAM" || pos === "RAM") return true;
      }
      if (Array.isArray(p.canAlsoPlay) && p.canAlsoPlay.some((c) => c.toUpperCase() === sl)) return true;
      return false;
    });
    if (match) result[slot.id] = { ...match, slotId: slot.id };
  }

  // Pass 2: Same position group (GK, DEF, MID, FWD)
  for (const slot of slots) {
    if (result[slot.id]) continue;
    const targetGroup = getPositionGroup(slot.label);
    const match = takeMatch((p) => getPositionGroup(p.position) === targetGroup);
    if (match) result[slot.id] = { ...match, slotId: slot.id };
  }

  // Pass 3: Fill any remaining open slots
  for (const slot of slots) {
    if (result[slot.id] || remaining.length === 0) continue;
    const nextPlayer = remaining.shift()!;
    result[slot.id] = { ...nextPlayer, slotId: slot.id };
  }

  return result;
}

export default function SquadPage() {
  const router = useRouter();
  const { session, hydrated: authHydrated, teams } = useAuth();
  const { region, setCaptainId, setViceCaptainId, t, language, matchFormat: storeMatchFormat, setMatchFormat: setStoreMatchFormat } = useAppStore();
  const currentTeamId = session?.team?.id || "team_demo";
  const hasActiveTeam = Boolean(session?.team);
  const useIsoLayout = typeof window !== "undefined" ? useLayoutEffect : useEffect;

  const [matchFormat, setMatchFormatState] = useState<MatchFormat>(() =>
    normalizeMatchFormat(session?.team?.format || storeMatchFormat)
  );
  const formatCfg = useMemo(() => getFormatConfig(matchFormat), [matchFormat]);
  const formatFormations = useMemo(() => {
    if (matchFormat === "11v11") {
      return Object.values(FORMATIONS);
    }
    return getFormatFormations(matchFormat).map((f) => ({
      id: f.id,
      name: f.name,
      category: f.category as any,
      description: f.description,
      slots: f.slots.map((s) => ({ id: s.id, label: s.label, role: s.role, x: s.x, y: s.y })),
    }));
  }, [matchFormat]);

  const [roster, setRoster] = useState<PlayerRosterItem[]>([]);
  const [availabilityMap, setAvailabilityMap] = useState<Record<string, AvailabilityStatus>>({});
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
  const [teamHubOpen, setTeamHubOpen] = useState(false);
  const [gravityItems, setGravityItems] = useState<GravityCloneItem[]>([]);

  // Prefetch AddPlayerModal chunk and likely next routes during idle after render
  useEffect(() => {
    const w = window as unknown as {
      requestIdleCallback?: (cb: () => void) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const prefetch = () => {
      void import("@/components/modals/add-player-modal");
      router.prefetch("/simulate");
      router.prefetch("/training");
      router.prefetch("/improve");
    };
    if (typeof w.requestIdleCallback === "function") {
      const id = w.requestIdleCallback(prefetch);
      return () => w.cancelIdleCallback?.(id);
    }
    const tid = setTimeout(prefetch, 200);
    return () => clearTimeout(tid);
  }, [router]);

  // Defer stadium backdrop image until after first paint & load settle
  const [backdropReady, setBackdropReady] = useState(false);
  const [backdropLoaded, setBackdropLoaded] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const trigger = () => setBackdropReady(true);
    const schedule = () => {
      timer = setTimeout(trigger, 3000);
    };
    if (document.readyState === "complete") {
      schedule();
    } else {
      window.addEventListener("load", schedule, { once: true });
    }
    window.addEventListener("pointerdown", trigger, { once: true, passive: true });
    window.addEventListener("keydown", trigger, { once: true, passive: true });
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("load", schedule);
      window.removeEventListener("pointerdown", trigger);
      window.removeEventListener("keydown", trigger);
    };
  }, []);

  // Undo Clear / Bench All snapshot & 5-second toast timer
  const [undoSnapshot, setUndoSnapshot] = useState<{
    message: string;
    roster: PlayerRosterItem[];
    pitchAssignments: Record<string, PlayerRosterItem>;
    captainId: string | null;
    viceCaptainId: string | null;
  } | null>(null);
  const undoTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [printToast, setPrintToast] = useState<string | null>(null);
  const printToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [autoBuildTargets, setAutoBuildTargets] = useState<AutoBuildCursorTarget[]>([]);
  const [autoBuildMessage, setAutoBuildMessage] = useState<string | null>(null);
  const autoBuildMsgTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (printToastTimerRef.current) clearTimeout(printToastTimerRef.current);
      if (autoBuildMsgTimerRef.current) clearTimeout(autoBuildMsgTimerRef.current);
    };
  }, []);

  const handlePrintSquad = async () => {
    const assignedIds = new Set(Object.values(pitchAssignments).map((p) => p.id));
    const starters = placedSlots
      .filter((slot) => Boolean(pitchAssignments[slot.id]))
      .map((slot) => {
        const p = pitchAssignments[slot.id];
        return {
          slotLabel: slot.label,
          number: p.number,
          name: p.name,
          x: slot.x,
          y: slot.y,
          isCaptain: p.leadershipRole === "captain",
          isViceCaptain: p.leadershipRole === "vice_captain",
        };
      });
    const bench = roster
      .filter((p) => !assignedIds.has(p.id))
      .map((p) => ({
        number: p.number,
        name: p.name,
        position: p.position,
      }));

    if (starters.length === 0 && bench.length === 0) {
      if (printToastTimerRef.current) clearTimeout(printToastTimerRef.current);
      setPrintToast("Squad is empty — add players to print.");
      printToastTimerRef.current = setTimeout(() => setPrintToast(null), 4000);
      return;
    }

    await downloadSquadReceipt({
      teamName: session?.team?.name || "MeshMat FC",
      formationName,
      starters,
      bench,
    });
  };

  const [exportingCard, setExportingCard] = useState(false);

  const handleExportLineupCard = async () => {
    if (exportingCard) return;
    const assignedIds = new Set(Object.values(pitchAssignments).map((p) => p.id));
    const cardPlayers: LineupCardPlayer[] = placedSlots
      .filter((slot) => Boolean(pitchAssignments[slot.id]))
      .map((slot) => {
        const p = pitchAssignments[slot.id];
        return {
          slotLabel: slot.label,
          name: p.name,
          number: p.number,
          position: p.position,
          x: slot.x,
          y: slot.y,
          isCaptain: p.leadershipRole === "captain",
          isViceCaptain: p.leadershipRole === "vice_captain",
        };
      });

    if (cardPlayers.length === 0 && roster.length === 0) {
      if (printToastTimerRef.current) clearTimeout(printToastTimerRef.current);
      setPrintToast("Squad is empty — add players to export a lineup card.");
      printToastTimerRef.current = setTimeout(() => setPrintToast(null), 4000);
      return;
    }

    const shareCode = resolveShareJoinCode({ team: session?.team, teamsList: teams });
    const benchCount = roster.filter((p) => !assignedIds.has(p.id)).length;
    setExportingCard(true);
    try {
      await exportLineupCardPng({
        teamName: session?.team?.name || "MeshMat FC",
        matchFormat,
        formationName,
        players: cardPlayers,
        benchCount,
        teamCode: shareCode,
      });
    } finally {
      setExportingCard(false);
    }
  };

  const squadStartersForShare = useMemo<WhatsAppLineupStarter[]>(() => {
    return placedSlots
      .filter((slot) => Boolean(pitchAssignments[slot.id]))
      .map((slot) => {
        const p = pitchAssignments[slot.id];
        return {
          slotLabel: slot.label,
          name: p.name,
          number: p.number,
          position: p.position,
        };
      });
  }, [placedSlots, pitchAssignments]);

  const squadWhatsAppHref = useMemo(() => {
    if (!session?.team) return "";
    const shareCode = resolveShareJoinCode({ team: session.team, teamsList: teams });
    return buildWhatsAppLineupShareUrl({
      teamName: session.team.name,
      matchFormat,
      formationName,
      starters: squadStartersForShare,
      teamCode: shareCode,
    });
  }, [session?.team, teams, matchFormat, formationName, squadStartersForShare]);

  // First-visit hint (dismissible & remembered; read before paint to prevent CLS)
  const [squadHintHydrated, setSquadHintHydrated] = useState(false);
  const [squadHintDismissed, setSquadHintDismissed] = useState(true);
  useIsoLayout(() => {
    setSquadHintHydrated(true);
    try {
      setSquadHintDismissed(localStorage.getItem("meshmat:squad-hint-dismissed") === "1");
    } catch {
      setSquadHintDismissed(false);
    }
  }, []);
  const dismissSquadHint = useCallback(() => {
    setSquadHintDismissed(true);
    try {
      localStorage.setItem("meshmat:squad-hint-dismissed", "1");
    } catch { }
  }, []);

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

      // If dropped on the player who already holds this tag, nothing changes
      if (targetPlayer.leadershipRole === role) return;

      const nextRoster = roster.map((p) => {
        if (p.id === playerId) {
          return { ...p, leadershipRole: role };
        }
        if (p.leadershipRole === role) {
          return { ...p, leadershipRole: "none" as const };
        }
        return p;
      });

      const nextAssignments: Record<string, PlayerRosterItem> = {};
      for (const [sId, p] of Object.entries(pitchAssignments)) {
        if (p.id === playerId) {
          nextAssignments[sId] = { ...p, leadershipRole: role };
        } else if (p.leadershipRole === role) {
          nextAssignments[sId] = { ...p, leadershipRole: "none" };
        } else {
          nextAssignments[sId] = p;
        }
      }

      const nextCaptainId = nextRoster.find((p) => p.leadershipRole === "captain")?.id ?? null;
      const nextViceCaptainId = nextRoster.find((p) => p.leadershipRole === "vice_captain")?.id ?? null;

      setCaptainId(nextCaptainId);
      setViceCaptainId(nextViceCaptainId);
      setRoster(nextRoster);
      setPitchAssignments(nextAssignments);

      // Persist immediately to v2-store and squad layout
      setStoredArmbands(nextCaptainId, nextViceCaptainId);
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(`meshmat:squad-roster:${currentTeamId}`, JSON.stringify(nextRoster));
          const currentStored = getStoredSquad();
          if (currentStored) {
            setStoredSquad({
              ...currentStored,
              captainId: nextCaptainId,
              viceCaptainId: nextViceCaptainId,
              players: currentStored.players.map((p) => {
                if (p.id === playerId) return { ...p, leadershipRole: role };
                if (p.leadershipRole === role) return { ...p, leadershipRole: "none" };
                return p;
              }),
              roster: nextRoster.map((p, i) => normalizePlayer(p, i)),
            });
          }
        } catch { }
      }

      // Persist to backend asynchronously
      try {
        await api.updatePlayer(playerId, { leadershipRole: role });
      } catch { }
    },
    [roster, pitchAssignments, currentTeamId]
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
      assignments: Record<string, PlayerRosterItem>,
      rosterOverride?: PlayerRosterItem[],
      formatOverride?: MatchFormat
    ) => {
      const effectiveFmt = formatOverride ?? matchFormat;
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

      const effectiveRoster = rosterOverride ?? roster;

      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(`${SQUAD_STORAGE_KEY_PREFIX}${tId}`, JSON.stringify(storageData));
          localStorage.setItem(`${SQUAD_STORAGE_KEY_PREFIX}${tId}_${region}`, JSON.stringify(storageData));
          localStorage.setItem(`meshmat:squad-roster:${tId}`, JSON.stringify(effectiveRoster));
          // Shared v2 store sync
          setStoredSquad({
            format: effectiveFmt,
            formationId: fId,
            formationName: fName,
            captainId: currentCaptain?.id || null,
            viceCaptainId: currentViceCaptain?.id || null,
            players: slots.map((s, i) => {
              const assigned = assignments[s.id];
              return normalizePlayer(
                assigned
                  ? { ...assigned, x: s.x, y: s.y, slotId: s.id, slotLabel: s.label }
                  : { id: `slot_${s.id}`, name: "", number: i + 1, position: s.label, x: s.x, y: s.y, slotId: s.id, slotLabel: s.label },
                i
              );
            }).filter((p) => !!assignments[p.slotId || ""]),
            roster: effectiveRoster.map((p, i) => normalizePlayer(p, i)),
          });
        } catch (e) { }
      }

      // Sync to Relate graph backend asynchronously
      setSyncing(true);
      api
        .saveSquadLayout({
          teamId: tId,
          formation: fName || fId,
          slotAssignments,
        })
        .catch(() => { })
        .finally(() => {
          setSyncing(false);
        });
    },
    [region, roster, currentCaptain?.id, currentViceCaptain?.id, matchFormat]
  );

  // Hydrate immediately from local squad store before first paint if available (avoids Skeleton LCP delay)
  useIsoLayout(() => {
    try {
      const storedSquad = getStoredSquad();
      const restoredFmt = normalizeMatchFormat(
        session?.team?.format || storedSquad?.format || storeMatchFormat
      );
      const restoredCfg = getFormatConfig(restoredFmt);
      setMatchFormatState(restoredFmt);
      const storedRoster = (storedSquad?.roster || []).filter((p) => !isOldNeutralPlayer(p)) as unknown as PlayerRosterItem[];
      if (storedSquad && Array.isArray(storedSquad.players) && storedSquad.players.length > 0 && storedRoster.length > 0) {
        const rawFId = storedSquad.formationId || restoredCfg.defaultFormationId;
        const isValidFId =
          restoredFmt === "11v11"
            ? Boolean(FORMATIONS[rawFId])
            : restoredCfg.formations.some((f) => f.id === rawFId);
        const fallbackForm =
          restoredFmt === "11v11"
            ? FORMATIONS[isValidFId ? rawFId : DEFAULT_FORMATION_ID]
            : getFormatFormationById(restoredFmt, isValidFId ? rawFId : restoredCfg.defaultFormationId);
        const restoredFId = fallbackForm.id;
        const restoredFName = isValidFId && storedSquad.formationName ? storedSquad.formationName : fallbackForm.name;
        const baseSlots = fallbackForm.slots.map((s) => ({ id: s.id, label: s.label, role: s.role, x: s.x, y: s.y }));
        const restoredSlots: FormationSlot[] =
          storedSquad.players.length === restoredCfg.playerCount
            ? storedSquad.players.map((p) => ({
              id: p.slotId || `pos_${p.number}`,
              label: p.slotLabel || p.position || "POS",
              role: inferTacticalRole(p.x, p.y).role,
              x: p.x,
              y: p.y,
            }))
            : baseSlots;
        const restoredAssignments: Record<string, PlayerRosterItem> = {};
        for (const sp of storedSquad.players) {
          const match = storedRoster.find((ply) => ply.id === sp.id);
          if (match) restoredAssignments[sp.slotId || `pos_${sp.number}`] = match;
        }
        setRoster(storedRoster);
        setPlacedSlots(restoredSlots);
        setFormationId(restoredFId);
        setFormationName(restoredFName);
        setPitchAssignments(restoredAssignments);
        setLoading(false);
      }
    } catch { }
  }, [currentTeamId]);

  const fetchAvailability = useCallback(async (targetTeamId: string) => {
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(`meshmat:availability:${targetTeamId}`);
        if (raw) {
          const parsed = JSON.parse(raw) as Record<string, { status?: AvailabilityStatus }>;
          if (parsed && typeof parsed === "object") {
            const hydrated: Record<string, AvailabilityStatus> = {};
            for (const [pid, rec] of Object.entries(parsed)) {
              if (rec?.status === "playing" || rec?.status === "sub" || rec?.status === "out") {
                hydrated[pid] = rec.status;
              }
            }
            if (Object.keys(hydrated).length > 0) {
              setAvailabilityMap((prev) => ({ ...hydrated, ...prev }));
            }
          }
        }
      } catch {}
    }

    try {
      const availRes = await api.getTeamAvailability(targetTeamId);
      const nextMap: Record<string, AvailabilityStatus> = {};
      for (const [pid, rec] of Object.entries(availRes.availability || {})) {
        if (rec?.status === "playing" || rec?.status === "sub" || rec?.status === "out") {
          nextMap[pid] = rec.status;
        }
      }
      setAvailabilityMap(nextMap);
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(
            `meshmat:availability:${targetTeamId}`,
            JSON.stringify(availRes.availability || {})
          );
        } catch {}
      }
    } catch {
      // Keep optimistic/local availability when offline
    }
  }, []);

  const fetchSquadData = async (targetTeamId: string) => {
    void fetchAvailability(targetTeamId);
    const storedBefore = getStoredSquad();
    const hasLocalAlready = Boolean(storedBefore && Array.isArray(storedBefore.players) && storedBefore.players.length > 0);
    if (!hasLocalAlready) {
      setLoading(true);
    }
    setError(null);
    try {
      // Fetch full squad (roster + graph-persisted layout)
      const res = await api.getSquad(targetTeamId);
      const fetchedRoster = (res.roster || []).filter((p) => !isOldNeutralPlayer(p));
      const storedSquad = getStoredSquad();
      const storedRoster = (storedSquad?.roster || []).filter((p) => !isOldNeutralPlayer(p)) as unknown as PlayerRosterItem[];

      let localRoster: PlayerRosterItem[] = [];
      if (typeof window !== "undefined") {
        try {
          const rawR = localStorage.getItem(`meshmat:squad-roster:${targetTeamId}`);
          if (rawR) {
            const parsedR = JSON.parse(rawR);
            if (Array.isArray(parsedR)) {
              localRoster = parsedR.filter((p) => !isOldNeutralPlayer(p));
            }
          }
        } catch { }
      }

      const localById = new Map<string, PlayerRosterItem>();
      for (const lp of [
        ...localRoster,
        ...storedRoster,
        ...((storedSquad?.players || []) as unknown as PlayerRosterItem[]),
      ]) {
        if (lp?.id) localById.set(lp.id, lp);
      }

      const rawRoster =
        fetchedRoster.length > 0
          ? fetchedRoster
          : storedRoster.length > 0
            ? storedRoster
            : localRoster;
      const effectiveRoster = rawRoster.map((p) => {
        const localMatch = localById.get(p.id) as (PlayerRosterItem & { explicitAttributes?: Record<string, number> }) | undefined;
        const pAttrs = (p as PlayerRosterItem & { explicitAttributes?: Record<string, number> }).explicitAttributes;
        if (!pAttrs && localMatch?.explicitAttributes) {
          return { ...p, explicitAttributes: localMatch.explicitAttributes } as PlayerRosterItem;
        }
        return p;
      });

      // 1. Priority A: Hydrate from unified store (meshmat:v2:store) or saved layout
      const localLayout =
        (storedSquad && Array.isArray(storedSquad.players) && storedSquad.players.length > 0)
          ? {
            formationId: storedSquad.formationId,
            formationName: storedSquad.formationName,
            slotAssignments: storedSquad.players.map((p) => ({
              slotId: p.slotId || `pos_${p.number}`,
              playerId: p.id,
              x: p.x,
              y: p.y,
              label: p.slotLabel || p.position,
            })),
          }
          : getSavedLayoutFromStorage(`${targetTeamId}_${region}`) || getSavedLayoutFromStorage(targetTeamId);

      const activeFmt = normalizeMatchFormat(
        session?.team?.format || storedSquad?.format || storeMatchFormat
      );
      const activeFmtCfg = getFormatConfig(activeFmt);

      if (localLayout && localLayout.slotAssignments && localLayout.slotAssignments.length > 0 && effectiveRoster.length > 0) {
        const rawFId = localLayout.formationId || activeFmtCfg.defaultFormationId;
        const isValidFId =
          activeFmt === "11v11"
            ? Boolean(FORMATIONS[rawFId])
            : activeFmtCfg.formations.some((f) => f.id === rawFId);
        const fallbackForm =
          activeFmt === "11v11"
            ? FORMATIONS[isValidFId ? rawFId : DEFAULT_FORMATION_ID]
            : getFormatFormationById(activeFmt, isValidFId ? rawFId : activeFmtCfg.defaultFormationId);
        const restoredFId = fallbackForm.id;
        const restoredFName = isValidFId && localLayout.formationName ? localLayout.formationName : fallbackForm.name;
        const baseSlots = fallbackForm.slots.map((s) => ({ id: s.id, label: s.label, role: s.role, x: s.x, y: s.y }));

        const restoredSlots: FormationSlot[] =
          localLayout.slotAssignments.length === activeFmtCfg.playerCount
            ? localLayout.slotAssignments.map((sa) => ({
              id: sa.slotId,
              label: sa.label || "POS",
              role: inferTacticalRole(sa.x, sa.y).role,
              x: sa.x,
              y: sa.y,
            }))
            : baseSlots.map((bs) => {
              const saved = localLayout.slotAssignments.find((sa) => sa.slotId === bs.id);
              return saved
                ? {
                  id: saved.slotId,
                  label: saved.label || bs.label,
                  role: inferTacticalRole(saved.x, saved.y).role,
                  x: saved.x,
                  y: saved.y,
                }
                : bs;
            });

        const restoredAssignments: Record<string, PlayerRosterItem> = {};
        for (const sa of localLayout.slotAssignments) {
          if (sa.playerId) {
            const p = effectiveRoster.find((ply) => ply.id === sa.playerId);
            if (p) {
              restoredAssignments[sa.slotId] = p;
            }
          }
        }

        setMatchFormatState(activeFmt);
        setRoster(effectiveRoster);
        setPlacedSlots(restoredSlots);
        setFormationId(restoredFId);
        setFormationName(restoredFName);
        setPitchAssignments(restoredAssignments);
        setLoading(false);
        return;
      }

      // 2. Priority B: Empty start on team creation (never auto-seed without explicit Seed XI / Launch Demo XI)
      const defaultForm =
        activeFmt === "11v11"
          ? FORMATIONS[DEFAULT_FORMATION_ID]
          : getFormatFormationById(activeFmt, activeFmtCfg.defaultFormationId);
      const defaultSlots = defaultForm.slots.map((s) => ({ id: s.id, label: s.label, role: s.role, x: s.x, y: s.y }));
      setMatchFormatState(activeFmt);
      setRoster(effectiveRoster);
      setPlacedSlots(defaultSlots);
      setFormationId(defaultForm.id);
      setFormationName(defaultForm.name);
      setPitchAssignments({});
    } catch (err: any) {
      setError(err.message || "Failed to load squad.");
    } finally {
      setLoading(false);
    }
  };

  // Seed Squad: ADDS format-exact seed players (5/7/9/11) only into EMPTY pitch slots and bench
  const handleSeedXI = () => {
    const existingIds = new Set<string>(roster.map((p) => p.id));
    Object.values(pitchAssignments).forEach((p) => {
      if (p) existingIds.add(p.id);
    });

    const seedPack = getFormatSeedSquad(matchFormat);
    const newStarterSeeds = seedPack.starters.filter((p) => !existingIds.has(p.id)).map((p) => ({
      ...p,
    }));
    const newBenchSeeds = seedPack.bench.filter((p) => !existingIds.has(p.id)).map((p) => ({
      ...p,
    }));

    const emptySlots = placedSlots.filter((s) => !pitchAssignments[s.id]);
    const addedMap =
      emptySlots.length > 0 && newStarterSeeds.length > 0
        ? mapPlayersToSlotsByPosition(emptySlots, newStarterSeeds)
        : {};
    const assignedNewIds = new Set(Object.values(addedMap).map((p) => p.id));

    const addedRosterEntries: PlayerRosterItem[] = [
      ...newStarterSeeds.map((p) => ({
        ...p,
        status: (assignedNewIds.has(p.id) ? "active" : "bench") as PlayerStatus,
      })),
      ...newBenchSeeds.map((p) => ({
        ...p,
        status: "bench" as PlayerStatus,
      })),
    ];

    const nextAssignments = { ...pitchAssignments, ...addedMap };
    const nextRoster = [...roster, ...addedRosterEntries];

    setRoster(nextRoster);
    setPitchAssignments(nextAssignments);
    persistSquadLayout(currentTeamId, formationId, formationName, placedSlots, nextAssignments, nextRoster, matchFormat);
    return {
      filledSlotIds: Object.keys(addedMap),
      addedBenchCount: addedRosterEntries.length,
    };
  };

  const handleAutoBuildFromBench = () => {
    const placedById = new Map<string, PlayerRosterItem>();
    roster.forEach((p) => placedById.set(p.id, p));
    Object.values(pitchAssignments).forEach((p) => {
      if (p) placedById.set(p.id, p);
    });
    const availablePool = Array.from(placedById.values());
    const { nextAssignments, newlyAssignedSlotIds } = buildOptimalXIFromRoster(
      placedSlots,
      availablePool,
      pitchAssignments
    );
    if (newlyAssignedSlotIds.length === 0) {
      setAutoBuildMessage(
        Object.keys(pitchAssignments).length >= formatCfg.playerCount
          ? `Starting ${formatCfg.label} lineup is already full.`
          : "No bench players available to assign."
      );
      if (autoBuildMsgTimerRef.current) clearTimeout(autoBuildMsgTimerRef.current);
      autoBuildMsgTimerRef.current = setTimeout(() => setAutoBuildMessage(null), 3200);
      return;
    }

    const assignedIds = new Set(Object.values(nextAssignments).map((p) => p.id));
    const nextRoster = availablePool.map((p) => ({
      ...p,
      status: (assignedIds.has(p.id) ? "starter" : "bench") as PlayerStatus,
    }));

    setRoster(nextRoster);
    setPitchAssignments(nextAssignments);
    persistSquadLayout(currentTeamId, formationId, formationName, placedSlots, nextAssignments, nextRoster, matchFormat);
    setAutoBuildMessage(null);
    if (!prefersReducedMotion()) {
      void import("@/components/fx/auto-build-cursors").then(({ captureAutoBuildTargets }) => {
        const targets = captureAutoBuildTargets(newlyAssignedSlotIds);
        if (targets.length > 0) {
          setAutoBuildTargets(targets);
        }
      });
    }
  };

  const formationRecommendation = useMemo(() => {
    const byId = new Map<string, PlayerRosterItem>();
    roster.forEach((p) => byId.set(p.id, p));
    Object.values(pitchAssignments).forEach((p) => {
      if (p) byId.set(p.id, p);
    });
    return recommendBestFormation(Array.from(byId.values()), language, matchFormat);
  }, [roster, pitchAssignments, language, matchFormat]);

  const handleApplyRecommendedFormation = () => {
    if (!formationRecommendation) return;
    const f =
      matchFormat === "11v11"
        ? FORMATIONS[formationRecommendation.formationId]
        : getFormatFormationById(matchFormat, formationRecommendation.formationId);
    if (!f) return;
    const newSlots = f.slots.map((s) => ({ id: s.id, label: s.label, role: s.role, x: s.x, y: s.y }));
    const byId = new Map<string, PlayerRosterItem>();
    roster.forEach((p) => byId.set(p.id, p));
    Object.values(pitchAssignments).forEach((p) => {
      if (p) byId.set(p.id, p);
    });
    const allPlayers = Array.from(byId.values());
    const { nextAssignments } = buildOptimalXIFromRoster(newSlots, allPlayers, {});
    const assignedIds = new Set(Object.values(nextAssignments).map((p) => p.id));
    const nextRoster = allPlayers.map((p) => ({
      ...p,
      status: (assignedIds.has(p.id) ? "starter" : "bench") as PlayerStatus,
    }));

    setFormationId(f.id);
    setFormationName(f.name);
    setPlacedSlots(newSlots);
    setPitchAssignments(nextAssignments);
    setRoster(nextRoster);
    persistSquadLayout(currentTeamId, f.id, f.name, newSlots, nextAssignments, nextRoster, matchFormat);
  };

  const handleFormatSwitch = (nextFmtRaw: string) => {
    if (hasActiveTeam) return;
    const nextFmt = normalizeMatchFormat(nextFmtRaw);
    if (nextFmt === matchFormat) return;
    const nextCfg = getFormatConfig(nextFmt);
    const defaultForm =
      nextFmt === "11v11"
        ? FORMATIONS[DEFAULT_FORMATION_ID]
        : getFormatFormationById(nextFmt, nextCfg.defaultFormationId);
    const newSlots: FormationSlot[] = defaultForm.slots.map((s) => ({
      id: s.id,
      label: s.label,
      role: s.role,
      x: s.x,
      y: s.y,
    }));

    const byId = new Map<string, PlayerRosterItem>();
    roster.forEach((p) => byId.set(p.id, p));
    Object.values(pitchAssignments).forEach((p) => {
      if (p) byId.set(p.id, p);
    });
    const allPlayers = Array.from(byId.values());
    const { nextAssignments } =
      allPlayers.length > 0
        ? buildOptimalXIFromRoster(newSlots, allPlayers, {})
        : { nextAssignments: {} as Record<string, PlayerRosterItem> };
    const assignedIds = new Set(Object.values(nextAssignments).map((p) => p.id));
    const nextRoster = allPlayers.map((p) => ({
      ...p,
      status: (assignedIds.has(p.id) ? "starter" : "bench") as PlayerStatus,
    }));

    setMatchFormatState(nextFmt);
    setStoreMatchFormat(nextFmt);
    setFormationId(defaultForm.id);
    setFormationName(defaultForm.name);
    setPlacedSlots(newSlots);
    setPitchAssignments(nextAssignments);
    setRoster(nextRoster);
    persistSquadLayout(currentTeamId, defaultForm.id, defaultForm.name, newSlots, nextAssignments, nextRoster, nextFmt);
  };

  const handleAutoBuild = () => {
    const { filledSlotIds, addedBenchCount } = handleSeedXI();
    if (filledSlotIds.length === 0 && addedBenchCount === 0) {
      setAutoBuildMessage("Squad is already full.");
      if (autoBuildMsgTimerRef.current) clearTimeout(autoBuildMsgTimerRef.current);
      autoBuildMsgTimerRef.current = setTimeout(() => setAutoBuildMessage(null), 3200);
      return;
    }
    setAutoBuildMessage(null);
    if (!prefersReducedMotion()) {
      void import("@/components/fx/auto-build-cursors").then(({ captureAutoBuildTargets }) => {
        const targets = captureAutoBuildTargets(filledSlotIds);
        if (targets.length > 0) {
          setAutoBuildTargets(targets);
        }
      });
    }
  };

  useEffect(() => {
    if (!session?.team?.format) return;
    const teamFmt = normalizeMatchFormat(session.team.format);
    if (teamFmt === matchFormat) return;
    const teamCfg = getFormatConfig(teamFmt);
    const defaultForm =
      teamFmt === "11v11"
        ? FORMATIONS[DEFAULT_FORMATION_ID]
        : getFormatFormationById(teamFmt, teamCfg.defaultFormationId);
    const newSlots: FormationSlot[] = defaultForm.slots.map((s) => ({
      id: s.id,
      label: s.label,
      role: s.role,
      x: s.x,
      y: s.y,
    }));
    setMatchFormatState(teamFmt);
    setStoreMatchFormat(teamFmt);
    setFormationId(defaultForm.id);
    setFormationName(defaultForm.name);
    setPlacedSlots(newSlots);
  }, [session?.team?.format, matchFormat, setStoreMatchFormat]);

  useEffect(() => {
    fetchSquadData(currentTeamId);
  }, [currentTeamId, region]);

  useEffect(() => {
    if (!authHydrated) return;
    void fetchAvailability(currentTeamId);
    if (!hasActiveTeam) return;

    const onFocus = () => {
      void fetchAvailability(currentTeamId);
    };
    window.addEventListener("focus", onFocus);
    const intervalId = window.setInterval(() => {
      void fetchAvailability(currentTeamId);
    }, 15_000);

    return () => {
      window.removeEventListener("focus", onFocus);
      window.clearInterval(intervalId);
    };
  }, [authHydrated, hasActiveTeam, currentTeamId, fetchAvailability]);

  const availabilityRoster = useMemo(() => {
    const byId = new Map<string, PlayerRosterItem>();
    for (const p of roster) {
      if (p?.id) byId.set(p.id, p);
    }
    for (const p of Object.values(pitchAssignments)) {
      if (p?.id && !byId.has(p.id)) byId.set(p.id, p);
    }
    return Array.from(byId.values());
  }, [roster, pitchAssignments]);

  const fieldedPlayerIdSet = useMemo(
    () => new Set(Object.values(pitchAssignments).map((p) => p.id)),
    [pitchAssignments]
  );

  const getEffectiveAvailability = useCallback(
    (player: PlayerRosterItem): AvailabilityStatus => {
      const explicit = availabilityMap[player.id];
      if (explicit === "playing" || explicit === "sub" || explicit === "out") {
        return explicit;
      }
      if (fieldedPlayerIdSet.has(player.id)) return "playing";
      if (player.status === "reserve" || player.playing === false) return "out";
      if (player.status === "bench") return "sub";
      return "playing";
    },
    [availabilityMap, fieldedPlayerIdSet]
  );

  const availabilityCounts = useMemo(() => {
    let playing = 0;
    let sub = 0;
    let out = 0;
    for (const p of availabilityRoster) {
      const st = getEffectiveAvailability(p);
      if (st === "playing") playing += 1;
      else if (st === "sub") sub += 1;
      else out += 1;
    }
    return { playing, sub, out };
  }, [availabilityRoster, getEffectiveAvailability]);

  const handleCyclePlayerAvailability = useCallback(
    async (playerId: string, currentStatus: AvailabilityStatus) => {
      const nextStatus: AvailabilityStatus =
        currentStatus === "playing" ? "sub" : currentStatus === "sub" ? "out" : "playing";

      setAvailabilityMap((prev) => {
        const updated = { ...prev, [playerId]: nextStatus };
        if (typeof window !== "undefined") {
          try {
            const storedRaw = localStorage.getItem(`meshmat:availability:${currentTeamId}`);
            const storedObj = storedRaw ? JSON.parse(storedRaw) : {};
            storedObj[playerId] = {
              playerId,
              status: nextStatus,
              updatedAt: new Date().toISOString(),
            };
            localStorage.setItem(`meshmat:availability:${currentTeamId}`, JSON.stringify(storedObj));
          } catch {}
        }
        return updated;
      });

      try {
        const res = await api.setPlayerAvailability(currentTeamId, playerId, nextStatus);
        if (res?.record?.status) {
          setAvailabilityMap((prev) => ({
            ...prev,
            [playerId]: res.record.status,
          }));
        }
      } catch {
        // Optimistic update preserved locally
      }
    },
    [currentTeamId]
  );

  const canManageRoster = session?.member?.role
    ? ["owner", "coach", "captain", "vice_captain"].includes(session.member.role.toLowerCase() as any)
    : false;

  // Handle formation preset selection: re-slot current fielded players by position
  const handleFormationSelect = (newFormationId: string, newSlots: FormationSlot[]) => {
    const fName =
      formatFormations.find((f) => f.id === newFormationId)?.name ||
      FORMATIONS[newFormationId]?.name ||
      newFormationId;
    setFormationId(newFormationId);
    setFormationName(fName);
    setPlacedSlots(newSlots);

    const currentFielded = Object.values(pitchAssignments).filter(Boolean);
    const nextAssignments =
      currentFielded.length > 0
        ? mapPlayersToSlotsByPosition(newSlots, currentFielded)
        : {};

    setPitchAssignments(nextAssignments);
    persistSquadLayout(currentTeamId, newFormationId, fName, newSlots, nextAssignments, undefined, matchFormat);
  };

  // Handle free-form drag coordinate change of pitch slots
  const handleSlotsChange = (newSlots: FormationSlot[], newFormationName: string) => {
    setPlacedSlots(newSlots);
    setFormationName(newFormationName);
    persistSquadLayout(currentTeamId, formationId, newFormationName, newSlots, pitchAssignments);
  };

  // Assign player to slot (places on empty slot, or swaps with fielded player on occupied slot)
  const handleAssignPlayerToSlot = (slotId: string, player: PlayerRosterItem) => {
    const targetSlot = placedSlots.find((s) => s.id === slotId);
    const existingEntry = Object.entries(pitchAssignments).find(([, p]) => p.id === player.id);
    const displacedPlayer = pitchAssignments[slotId];

    const nextAssignments = { ...pitchAssignments };
    if (existingEntry) {
      delete nextAssignments[existingEntry[0]];
    }

    const updatedIncoming: PlayerRosterItem = {
      ...player,
      status: "starter",
      playing: true,
      slotId,
      slotLabel: targetSlot?.label || player.slotLabel || player.position,
    };

    if (displacedPlayer && displacedPlayer.id !== player.id) {
      if (existingEntry) {
        const sourceSlot = placedSlots.find((s) => s.id === existingEntry[0]);
        nextAssignments[existingEntry[0]] = {
          ...displacedPlayer,
          status: "starter",
          playing: true,
          slotId: existingEntry[0],
          slotLabel: sourceSlot?.label || displacedPlayer.slotLabel || displacedPlayer.position,
        };
      }
    }

    nextAssignments[slotId] = updatedIncoming;

    const assignedByPlayerId = new Map<string, PlayerRosterItem>();
    for (const [sId, p] of Object.entries(nextAssignments)) {
      if (p) assignedByPlayerId.set(p.id, { ...p, slotId: sId });
    }

    const nextRoster = roster.map((r) => {
      const assigned = assignedByPlayerId.get(r.id);
      if (assigned) {
        return {
          ...r,
          ...assigned,
          leadershipRole: r.leadershipRole ?? assigned.leadershipRole ?? "none",
          status: "starter" as PlayerStatus,
          playing: true,
        };
      }
      return {
        ...r,
        status: "bench" as PlayerStatus,
        playing: false,
        slotId: null,
        slotLabel: null,
      };
    });

    setRoster(nextRoster);
    setPitchAssignments(nextAssignments);
    persistSquadLayout(currentTeamId, formationId, formationName, placedSlots, nextAssignments, nextRoster);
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

  // Swap two slots on pitch (updates assigned positions cleanly, preserves C / VC armbands)
  const handleSwapSlots = (sourceSlotId: string, targetSlotId: string) => {
    if (sourceSlotId === targetSlotId) return;
    const sourceSlot = placedSlots.find((s) => s.id === sourceSlotId);
    const targetSlot = placedSlots.find((s) => s.id === targetSlotId);
    const sourcePlayer = pitchAssignments[sourceSlotId];
    const targetPlayer = pitchAssignments[targetSlotId];
    if (!sourcePlayer) return;

    const nextAssignments = { ...pitchAssignments };
    const nextSourceForTarget: PlayerRosterItem = {
      ...sourcePlayer,
      status: "starter",
      playing: true,
      slotId: targetSlotId,
      slotLabel: targetSlot?.label || sourcePlayer.slotLabel || sourcePlayer.position,
      leadershipRole: sourcePlayer.leadershipRole || "none",
    };

    if (targetPlayer) {
      const nextTargetForSource: PlayerRosterItem = {
        ...targetPlayer,
        status: "starter",
        playing: true,
        slotId: sourceSlotId,
        slotLabel: sourceSlot?.label || targetPlayer.slotLabel || targetPlayer.position,
        leadershipRole: targetPlayer.leadershipRole || "none",
      };
      nextAssignments[sourceSlotId] = nextTargetForSource;
      nextAssignments[targetSlotId] = nextSourceForTarget;
    } else {
      nextAssignments[targetSlotId] = nextSourceForTarget;
      delete nextAssignments[sourceSlotId];
    }

    const assignedByPlayerId = new Map<string, PlayerRosterItem>();
    for (const p of Object.values(nextAssignments)) {
      if (p) assignedByPlayerId.set(p.id, p);
    }

    const nextRoster = roster.map((r) => {
      const updated = assignedByPlayerId.get(r.id);
      if (updated) {
        return {
          ...r,
          ...updated,
          leadershipRole: r.leadershipRole ?? updated.leadershipRole ?? "none",
        };
      }
      return r;
    });

    setRoster(nextRoster);
    setPitchAssignments(nextAssignments);
    persistSquadLayout(currentTeamId, formationId, formationName, placedSlots, nextAssignments, nextRoster);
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

  // Move every fielded player to the bench, with 5s Undo toast
  const handleBenchAll = () => {
    if (Object.keys(pitchAssignments).length === 0) return;

    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setUndoSnapshot({
      message: "All fielded players moved to bench.",
      roster: [...roster],
      pitchAssignments: { ...pitchAssignments },
      captainId: currentCaptain?.id || null,
      viceCaptainId: currentViceCaptain?.id || null,
    });
    undoTimerRef.current = setTimeout(() => {
      setUndoSnapshot(null);
    }, 5000);

    if (!prefersReducedMotion()) {
      const snapshot = { ...pitchAssignments };
      void import("@/components/fx/gravity-overlay").then(({ capturePitchTokenClones }) => {
        const clones = capturePitchTokenClones(snapshot);
        if (clones.length > 0) setGravityItems(clones);
      });
    }

    const benchedRoster = roster.map((p) => ({
      ...p,
      status: "bench" as PlayerStatus,
      playing: false,
      slotId: null,
    }));
    setRoster(benchedRoster);
    setPitchAssignments({});
    setSelectedSlotId(null);
    setStoredSquad({
      format: matchFormat,
      formationId,
      formationName,
      captainId: currentCaptain?.id || null,
      viceCaptainId: currentViceCaptain?.id || null,
      players: [],
      roster: benchedRoster.map((p, i) => normalizePlayer(p, i)),
    });
  };

  // Clear all players from pitch AND bench (including captain/vice-captain), with 5s Undo toast
  const handleClearPitch = () => {
    if (roster.length === 0 && Object.keys(pitchAssignments).length === 0) return;

    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setUndoSnapshot({
      message: "Squad cleared from pitch and bench.",
      roster: [...roster],
      pitchAssignments: { ...pitchAssignments },
      captainId: currentCaptain?.id || null,
      viceCaptainId: currentViceCaptain?.id || null,
    });
    undoTimerRef.current = setTimeout(() => {
      setUndoSnapshot(null);
    }, 5000);

    if (!prefersReducedMotion()) {
      const snapshot = { ...pitchAssignments };
      void import("@/components/fx/gravity-overlay").then(({ capturePitchTokenClones }) => {
        const clones = capturePitchTokenClones(snapshot);
        if (clones.length > 0) setGravityItems(clones);
      });
    }

    setRoster([]);
    setPitchAssignments({});
    setSelectedSlotId(null);
    setCaptainId(null);
    setViceCaptainId(null);
    clearStoredSquad();
    if (typeof window !== "undefined") {
      try {
        localStorage.removeItem(`${SQUAD_STORAGE_KEY_PREFIX}${currentTeamId}`);
        localStorage.removeItem(`${SQUAD_STORAGE_KEY_PREFIX}${currentTeamId}_${region}`);
      } catch { }
    }
  };

  const handleUndoClear = () => {
    if (!undoSnapshot) return;
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setRoster(undoSnapshot.roster);
    setPitchAssignments(undoSnapshot.pitchAssignments);
    setCaptainId(undoSnapshot.captainId);
    setViceCaptainId(undoSnapshot.viceCaptainId);
    setStoredSquad({
      format: matchFormat,
      formationId,
      formationName,
      captainId: undoSnapshot.captainId,
      viceCaptainId: undoSnapshot.viceCaptainId,
      players: Object.values(undoSnapshot.pitchAssignments).map((p, i) => normalizePlayer(p, i)),
      roster: undoSnapshot.roster.map((p, i) => normalizePlayer(p, i)),
    });
    setUndoSnapshot(null);
  };

  // Inline update player profile
  const handleUpdatePlayer = (updatedPlayer: PlayerRosterItem) => {
    const nextRoster = roster.map((p) =>
      p.id === updatedPlayer.id ? { ...p, ...updatedPlayer } : p
    );
    setRoster(nextRoster);
    setPitchAssignments((prev) => {
      const next = { ...prev };
      for (const [slotId, p] of Object.entries(next)) {
        if (p.id === updatedPlayer.id) {
          next[slotId] = { ...p, ...updatedPlayer };
        }
      }
      persistSquadLayout(currentTeamId, formationId, formationName, placedSlots, next, nextRoster);
      return next;
    });
  };

  // Delete player from roster & pitch
  const handleDeletePlayer = (playerId: string) => {
    const nextRoster = roster.filter((p) => p.id !== playerId);
    setRoster(nextRoster);
    setPitchAssignments((prev) => {
      const next = { ...prev };
      for (const [slotId, p] of Object.entries(next)) {
        if (p.id === playerId) {
          delete next[slotId];
        }
      }
      persistSquadLayout(currentTeamId, formationId, formationName, placedSlots, next, nextRoster, matchFormat);
      return next;
    });
  };

  if (loading) {
    return (
      <div className="relative w-full h-[calc(100vh-68px)] flex flex-col p-0">
        <TacticalLoader isLoading={loading} label="Loading Squad Roster & Pitch Coordinates..." />
        {/* Full-bleed stadium backdrop */}
        <div
          className="fixed inset-0 -z-10 pointer-events-none bg-gradient-to-b from-slate-950 via-emerald-950/60 to-slate-950"
          aria-hidden="true"
        >
          {backdropReady && (
            <PitchPatternSvg className="absolute inset-0 w-full h-full -z-20 opacity-45 pointer-events-none" />
          )}
          <div className="absolute inset-0 bg-slate-950/45" />
          <div className="absolute inset-0 [background:radial-gradient(ellipse_at_center,transparent_35%,rgba(2,6,23,0.7)_100%)]" />
        </div>
        <PitchBoardSkeleton
          variant="squad"
          label="Loading Squad Roster & Pitch Coordinates..."
          className="py-2"
        />
      </div>
    );
  }

  return (
    <div className="relative w-full max-w-none mx-0 min-h-[calc(100dvh-5.5rem)] overflow-y-auto overflow-x-hidden flex flex-col px-0 py-2 gap-3">
      <TacticalLoader
        isLoading={syncing}
        delayMs={200}
        label="Syncing Tactical Layout..."
      />
      {/* FULL-PAGE STADIUM BACKDROP: Fixed full-bleed behind /squad */}
      <div
        className="fixed inset-0 -z-10 pointer-events-none bg-gradient-to-b from-slate-950 via-emerald-950/60 to-slate-950"
        aria-hidden="true"
      >
        {backdropReady && (
          <PitchPatternSvg className="absolute inset-0 w-full h-full -z-20 opacity-45 pointer-events-none" />
        )}
        {/* Tuned overlay vignette: bg-slate-950/45 with soft edge gradient so stadium arch, crowd & sky are clearly visible */}
        <div className="absolute inset-0 bg-slate-950/45" />
        <div className="absolute inset-0 [background:radial-gradient(ellipse_at_center,transparent_35%,rgba(2,6,23,0.7)_100%)]" />
      </div>

      {/* COMPACT FLOATING TOP HUD STRIP */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-2xl border border-border bg-surface shadow-lg">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-400 to-primary flex items-center justify-center text-slate-950 font-black text-xs shadow-md shrink-0">
            M
          </div>
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-base sm:text-lg font-black tracking-tight text-foreground truncate">
              {t["title.squad"] || t["squad.title"] || t.squadTitle || "Tactical Squad Board"}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* SIMULATE PLAY CTA BUTTON */}
          <Link href="/simulate">
            <Button
              variant="primary"
              size="sm"
              className="gap-1.5 text-sm font-black min-h-[44px] sm:min-h-0 sm:h-8 px-3 bg-gradient-to-r from-emerald-500 via-emerald-400 to-amber-400 text-slate-950 border border-amber-300 shadow-[0_0_15px_rgba(16,185,129,0.4)] hover:shadow-[0_0_22px_rgba(251,191,36,0.6)] hover:scale-105 transition-all"
            >
              <Play className="w-3.5 h-3.5 fill-slate-950 text-slate-950" />
              <span>{t["squad.simulatePlay"] || t.btnSimulatePlay || "Simulate Play"}</span>
            </Button>
          </Link>

          {canManageRoster && (
            <Button
              variant="outline"
              size="sm"
              aria-label="Add Player"
              onClick={() => setAddModalOpen(true)}
              className="gap-1.5 text-sm font-bold min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-8 px-2.5 border-white/20 hover:border-amber-400"
            >
              <UserPlus className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">{t["squad.addPlayer"] || t.addPlayer || "Add Player"}</span>
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid="team-hub-open-btn"
            aria-label="Open Team Chat and Weekly Log"
            onClick={() => setTeamHubOpen(true)}
            className="gap-1.5 text-sm font-bold min-h-[44px] sm:min-h-0 sm:h-8 px-2.5 border-white/20 hover:border-primary/70"
          >
            <MessageSquare className="w-3.5 h-3.5 text-primary" />
            <span className="hidden sm:inline">Team Chat</span>
          </Button>

          {hasActiveTeam && squadWhatsAppHref && (
            <a
              href={squadWhatsAppHref}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="squad-whatsapp-share-btn"
              aria-label="Share on WhatsApp"
              title="Share lineup on WhatsApp"
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-8 px-2.5 rounded-control border border-emerald-600/80 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold transition-colors touch-manipulation"
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Share on WhatsApp</span>
            </a>
          )}

          <button
            type="button"
            data-testid="squad-export-card-btn"
            aria-label="Download Card"
            title="Download 1080×1350 matchday lineup PNG"
            disabled={exportingCard}
            onClick={() => void handleExportLineupCard()}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 rounded-control border border-border bg-surface-2 hover:bg-surface-hover text-foreground text-sm font-bold transition-colors touch-manipulation cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>{exportingCard ? "Exporting..." : "Download Card"}</span>
          </button>

          <Button
            variant="ghost"
            size="sm"
            aria-label="Sync team roster"
            onClick={() => fetchSquadData(currentTeamId)}
            className="gap-1 text-sm text-muted hover:text-foreground min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-8 px-2"
            title="Sync team roster & layout"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sync</span>
          </Button>
        </div>
      </div>

      {/* Auth / Error Warning (if any) */}
      {(authHydrated && (!session?.team || error?.includes("401") || error?.toLowerCase().includes("session") || error?.toLowerCase().includes("auth"))) ? (
        <div className="shrink-0 p-3 rounded-2xl border border-amber-400/50 bg-amber-950/40 text-foreground flex items-center justify-between gap-3 shadow-lg backdrop-blur-xl">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="text-xs text-amber-300 font-medium">
              Team session inactive • Join or demo
            </div>
          </div>
          <Link href="/">
            <Button variant="primary" size="sm" className="gap-1 text-sm font-bold min-h-[44px] sm:min-h-0 sm:h-8 px-2.5">
              <span>Try Demo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>
      ) : error ? (
        <div className="shrink-0 p-2.5 rounded-xl border border-bad/30 bg-bad/10 text-bad text-sm flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => fetchSquadData(currentTeamId)} className="text-sm min-h-[44px] sm:min-h-0 sm:h-8 font-bold">
            Retry
          </Button>
        </div>
      ) : null}

      {/* TACTILE DRAGGABLE ARMBAND DOCK (Captain C & Vice-Captain VC) */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-1.5 rounded-2xl border border-border bg-surface shadow-lg">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-amber-400" />
          <span className="text-xs font-black uppercase tracking-wider text-foreground">
            Leadership Armband Dock
          </span>
          <span className="text-xs text-muted hidden md:inline font-medium">
            Drag C or VC to assign
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Captain (Gold C) Token */}
          <button
            type="button"
            onClick={() => setActiveArmbandRole((prev) => (prev === "captain" ? null : "captain"))}
            className={cn(
              "group min-h-[44px] flex items-center gap-2 px-2.5 py-1 rounded-xl border cursor-pointer transition-all select-none shadow-md",
              "bg-gradient-to-r from-amber-500/20 via-yellow-500/10 to-amber-600/20 border-amber-400/50 hover:border-amber-300 hover:scale-105",
              activeArmbandRole === "captain" ? "ring-2 ring-amber-400 border-amber-300 bg-amber-400/30 scale-105" : ""
            )}
            title="Tap to select, then tap a fielded player"
          >
            <div className="relative shrink-0">
              {currentCaptain ? (
                !isGeneratedAvatarUrl(currentCaptain.avatarUrl) ? (
                  <img
                    src={currentCaptain.avatarUrl}
                    alt={currentCaptain.name}
                    width={32}
                    height={32}
                    className="w-8 h-8 rounded-full object-cover object-top border-2 border-amber-300 ring-2 ring-amber-400/80 shadow-[0_0_12px_rgba(251,191,36,0.7)]"
                  />
                ) : (
                  <InitialsAvatar
                    name={currentCaptain.name}
                    size={32}
                    className="w-8 h-8 rounded-full border-2 border-amber-300 ring-2 ring-amber-400/80 shadow-[0_0_12px_rgba(251,191,36,0.7)]"
                  />
                )
              ) : (
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-300 via-amber-400 to-yellow-600 text-slate-950 font-black text-xs flex items-center justify-center shadow-[0_0_12px_rgba(251,191,36,0.8)] border border-amber-200">
                  C
                </div>
              )}
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-400 text-slate-950 font-black text-xs flex items-center justify-center border border-amber-200 ring-1 ring-slate-950">
                C
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-black uppercase tracking-wider text-amber-300 leading-tight">
                {t["squad.captain"] || "Captain"}
              </span>
              <span className="text-sm font-bold text-foreground max-w-[120px] truncate leading-tight">
                {currentCaptain ? currentCaptain.name : "Unassigned"}
              </span>
            </div>
          </button>

          {/* Vice-Captain (Silver VC) Token */}
          <button
            type="button"
            onClick={() => setActiveArmbandRole((prev) => (prev === "vice_captain" ? null : "vice_captain"))}
            className={cn(
              "group min-h-[44px] flex items-center gap-2 px-2.5 py-1 rounded-xl border cursor-pointer transition-all select-none shadow-md",
              "bg-gradient-to-r from-slate-300/15 via-slate-400/10 to-slate-200/15 border-slate-300/40 hover:border-white hover:scale-105",
              activeArmbandRole === "vice_captain" ? "ring-2 ring-slate-200 border-white bg-slate-300/30 scale-105" : ""
            )}
            title="Tap to select, then tap a fielded player"
          >
            <div className="relative shrink-0">
              {currentViceCaptain ? (
                !isGeneratedAvatarUrl(currentViceCaptain.avatarUrl) ? (
                  <img
                    src={currentViceCaptain.avatarUrl}
                    alt={currentViceCaptain.name}
                    width={32}
                    height={32}
                    className="w-8 h-8 rounded-full object-cover object-top border-2 border-white ring-2 ring-slate-200/80 shadow-[0_0_12px_rgba(226,232,240,0.7)]"
                  />
                ) : (
                  <InitialsAvatar
                    name={currentViceCaptain.name}
                    size={32}
                    className="w-8 h-8 rounded-full border-2 border-white ring-2 ring-slate-200/80 shadow-[0_0_12px_rgba(226,232,240,0.7)]"
                  />
                )
              ) : (
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-white via-slate-200 to-slate-400 text-slate-950 font-black text-xs flex items-center justify-center shadow-[0_0_12px_rgba(226,232,240,0.8)] border border-white">
                  VC
                </div>
              )}
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-white text-slate-950 font-black text-xs flex items-center justify-center border border-white ring-1 ring-slate-950">
                VC
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-black uppercase tracking-wider text-slate-300 leading-tight">
                {t["squad.viceCaptain"] || "Vice-Captain"}
              </span>
              <span className="text-sm font-bold text-foreground max-w-[120px] truncate leading-tight">
                {currentViceCaptain ? currentViceCaptain.name : "Unassigned"}
              </span>
            </div>
          </button>
        </div>
      </div>

      {/* Tap-to-Assign Armband Active Banner */}
      {activeArmbandRole && (
        <div className="shrink-0 px-3.5 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/60 text-amber-200 text-xs font-bold flex items-center justify-between shadow-lg animate-in fade-in-0">
          <span>
            👉 Tap player to assign{" "}
            <strong>{activeArmbandRole === "captain" ? "Captain (C)" : "Vice-Captain (VC)"}</strong>
          </span>
          <button
            type="button"
            onClick={() => setActiveArmbandRole(null)}
            className="text-sm uppercase font-black text-warn hover:text-foreground min-h-[44px] sm:min-h-0 px-3 py-1 sm:px-2 sm:py-0.5 rounded-control bg-surface border border-warn/40 hover:border-foreground transition-colors"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Compact Squad Overview Panel */}
      {(() => {
        const ov = computeSquadOverview(placedSlots, pitchAssignments);
        return (
          <div
            data-testid="squad-overview-panel"
            className="w-full shrink-0 px-3.5 py-2 rounded-xl bg-surface/90 border border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs font-mono tabular-nums"
          >
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase text-muted font-bold">Team OVR</span>
              <span data-testid="squad-team-ovr" className="px-2 py-0.5 rounded-lg bg-emerald-500 text-slate-950 font-black">
                {ov.teamOverall}
              </span>
            </div>
            <div data-testid="squad-ovr-bar" className="flex items-center gap-3">
              {[
                { label: "GK", val: ov.gk, cls: "text-warn", tid: "squad-ovr-gk" },
                { label: "DEF", val: ov.def, cls: "text-accent", tid: "squad-ovr-def" },
                { label: "MID", val: ov.mid, cls: "text-primary", tid: "squad-ovr-mid" },
                { label: "ATT", val: ov.att, cls: "text-bad", tid: "squad-ovr-att" },
              ].map((line) => (
                <div key={line.label} className="flex items-center gap-1">
                  <span className="text-muted text-xs">{line.label}</span>
                  <span data-testid={line.tid} className={cn("font-black text-xs", line.cls)}>{line.val}</span>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase text-muted font-bold">Formation Fit</span>
              <span
                className={cn(
                  "px-2 py-0.5 rounded-control font-black text-xs tabular-metric",
                  ov.formationFitPct >= 90
                    ? "bg-surface-2 border border-primary/40 text-primary"
                    : "bg-surface-2 border border-warn/40 text-warn"
                )}
              >
                {ov.formationFitPct}%
              </span>
            </div>
            <div
              data-testid="squad-headcount-pill"
              className={cn(
                "px-3 py-1 rounded-control border text-sm font-bold tabular-metric",
                availabilityCounts.playing >= formatCfg.playerCount
                  ? "bg-emerald-700 text-white border-emerald-600"
                  : "bg-surface-2 text-foreground border-border"
              )}
            >
              {availabilityCounts.playing}/{formatCfg.playerCount} Playing • {availabilityCounts.sub}{" "}
              {availabilityCounts.sub === 1 ? "Sub" : "Subs"}
              {availabilityCounts.out > 0 ? ` • ${availabilityCounts.out} Out` : ""}
            </div>
          </div>
        );
      })()}

      {/* PITCH & SIDE PANEL LAYOUT */}
      <div className="w-full flex flex-col lg:flex-row gap-3 items-stretch">
        {/* Pitch Container: zero margin inside stadium card, fills viewport height while allowing bench scroll below */}
        <div className="dark-surface flex-1 min-h-[650px] sm:min-h-[560px] lg:min-h-[calc(100dvh-11rem)] flex items-center justify-center p-0 rounded-card overflow-hidden relative shadow-2xl">
          <TacticalPitch
            roster={roster}
            pitchAssignments={pitchAssignments}
            selectedSlotId={selectedSlotId}
            formationId={formationId}
            placedSlots={placedSlots}
            matchFormat={matchFormat}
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

        {/* Side Panel: 240px wide on desktop */}
        <aside className="w-full lg:w-[240px] shrink-0 flex flex-col justify-between p-4 rounded-card bg-surface/95 backdrop-blur-md border border-border shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_16px_36px_rgba(0,0,0,0.4)] overflow-y-auto space-y-3">
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <div>
                <h2 className="text-base font-bold text-foreground">{t["squad.controlsTitle"] || "Squad Controls"}</h2>
                <p className="text-sm text-muted copy-clamp">{t["squad.formationLineup"] || "Formation & Lineup"}</p>
              </div>
              <span className={cn(
                "text-xs font-mono tabular-metric font-bold px-2.5 py-1 rounded-badge border",
                Object.keys(pitchAssignments).length === formatCfg.playerCount
                  ? "bg-surface-2 text-primary border-primary/40"
                  : "bg-surface-2 text-muted border-border"
              )}>
                {Object.keys(pitchAssignments).length}/{formatCfg.playerCount} {t["squad.fielded"] || "Fielded"}
              </span>
            </div>

            {/* Match Format (locked badge for active team; switcher only in unassigned/sandbox mode) */}
            <div className="space-y-1.5">
              {hasActiveTeam ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-muted">Match Format</span>
                  <span
                    data-testid="squad-format-locked-badge"
                    className="px-2.5 py-1 rounded-control bg-primary/15 text-primary border border-primary/40 text-sm font-mono font-black"
                  >
                    {formatCfg.label}
                  </span>
                </div>
              ) : (
                <>
                  <label htmlFor="squad-format-select" className="text-sm font-semibold text-muted">
                    Match Format
                  </label>
                  <div
                    role="group"
                    aria-label="Quick Match Format Pills"
                    className="grid grid-cols-4 gap-1"
                  >
                    {MATCH_FORMATS.map((fmt) => {
                      const active = matchFormat === fmt;
                      return (
                        <button
                          key={fmt}
                          type="button"
                          data-testid={`squad-format-pill-${fmt}`}
                          aria-pressed={active}
                          onClick={() => handleFormatSwitch(fmt)}
                          className={cn(
                            "min-h-[44px] min-w-[44px] px-1 py-1 rounded-control text-sm font-sans font-black border transition-colors touch-manipulation cursor-pointer flex items-center justify-center",
                            active
                              ? "bg-primary text-[var(--on-primary)] border-primary shadow-sm"
                              : "bg-surface-2 text-muted border-border hover:text-foreground hover:border-primary/50"
                          )}
                        >
                          {fmt}
                        </button>
                      );
                    })}
                  </div>
                  <select
                    id="squad-format-select"
                    data-testid="squad-format-select"
                    aria-label="Match Format"
                    value={matchFormat}
                    onChange={(e) => handleFormatSwitch(e.target.value)}
                    className="w-full h-11 px-2.5 text-sm font-bold font-mono rounded-control border border-border bg-surface-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
                  >
                    {MATCH_FORMATS.map((fmt) => {
                      const cfg = getFormatConfig(fmt);
                      return (
                        <option key={fmt} value={fmt} className="bg-surface-2 text-foreground py-1">
                          {cfg.label}
                        </option>
                      );
                    })}
                  </select>
                </>
              )}
            </div>

            {/* Formation Picker */}
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-muted">{t["squad.formation"] || "Formation"}</label>
              <select
                aria-label="Formation"
                value={formationId}
                onChange={(e) => {
                  const fId = e.target.value;
                  const f = formatFormations.find((item) => item.id === fId);
                  if (f) handleFormationSelect(fId, f.slots.map((s) => ({ ...s })));
                }}
                className="w-full h-11 px-2.5 text-sm font-bold font-mono rounded-control border border-border bg-surface-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer text-ellipsis whitespace-nowrap overflow-hidden"
              >
                {formatFormations.map((f) => (
                  <option key={f.id} value={f.id} className="bg-surface-2 text-foreground py-1">
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Action Buttons: Seed Squad, Bench All & Clear */}
            <div className="space-y-2 pt-1">
              <ClickMomentum className="w-full">
                <button
                  type="button"
                  data-testid="seed-xi-btn"
                  onClick={handleAutoBuild}
                  className="w-full min-h-[44px] h-11 px-4 rounded-control bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-400 text-slate-950 font-black text-sm border border-emerald-300/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_6px_20px_rgba(0,0,0,0.45),0_0_16px_rgba(16,185,129,0.3)] backdrop-blur-md hover:-translate-y-0.5 hover:border-emerald-200 active:scale-[0.98] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Sparkles className="w-4 h-4 fill-slate-950" />
                  <span>{matchFormat === "11v11" ? (t["squad.seedXi"] || "Seed XI") : `Seed ${formatCfg.label}`}</span>
                </button>
              </ClickMomentum>

              <button
                type="button"
                data-testid="auto-build-btn"
                onClick={handleAutoBuildFromBench}
                disabled={roster.length === 0 && Object.keys(pitchAssignments).length === 0}
                className="w-full min-h-[44px] sm:min-h-0 sm:h-10 px-4 rounded-control border border-cyan-400/50 bg-surface-2/95 backdrop-blur-md shadow-[0_6px_20px_rgba(0,0,0,0.4)] hover:bg-surface-hover hover:border-cyan-300/80 hover:-translate-y-0.5 active:scale-[0.98] text-foreground font-bold text-sm transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:transform-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Wand2 className="w-3.5 h-3.5 text-cyan-400" />
                <span>{t["squad.autoBuild"] || "Auto-build"}</span>
              </button>

              {autoBuildMessage && (
                <p
                  role="status"
                  data-testid="auto-build-message"
                  className="text-sm font-medium text-amber-300 px-1"
                >
                  {autoBuildMessage}
                </p>
              )}

              <button
                type="button"
                onClick={handleBenchAll}
                disabled={Object.keys(pitchAssignments).length === 0}
                className="w-full min-h-[44px] sm:min-h-0 sm:h-10 px-4 rounded-control border border-white/15 bg-surface-2/90 backdrop-blur-md shadow-[0_6px_20px_rgba(0,0,0,0.45)] hover:bg-white/[0.08] hover:border-amber-400/70 hover:-translate-y-0.5 active:scale-[0.98] text-foreground font-semibold text-sm transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:transform-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <ArrowDownToLine className="w-3.5 h-3.5 text-amber-400" />
                <span>{t["squad.benchAll"] || "Bench All"}</span>
              </button>

              <button
                type="button"
                onClick={handleClearPitch}
                disabled={roster.length === 0 && Object.keys(pitchAssignments).length === 0}
                className="w-full min-h-[44px] sm:min-h-0 sm:h-10 px-4 rounded-control border border-border bg-surface-2 shadow-sm hover:bg-surface-hover hover:border-bad/70 hover:-translate-y-0.5 active:scale-[0.98] text-muted hover:text-bad font-semibold text-sm transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:transform-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t["squad.clear"] || "Clear"}</span>
              </button>

              <button
                type="button"
                data-testid="print-squad-btn"
                onClick={() => void handlePrintSquad()}
                className="w-full min-h-[44px] sm:min-h-0 sm:h-10 px-4 rounded-control border border-white/15 bg-surface-2/90 backdrop-blur-md shadow-[0_6px_20px_rgba(0,0,0,0.45)] hover:bg-white/[0.08] hover:border-emerald-400/70 hover:-translate-y-0.5 active:scale-[0.98] text-foreground font-semibold text-sm transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Printer className="w-3.5 h-3.5 text-emerald-400" />
                <span>{t["squad.printSquad"] || "Print squad"}</span>
              </button>
            </div>

            <div className="p-3 rounded-inner bg-surface-2 border border-border text-sm text-muted leading-relaxed copy-clamp">
              {t["squad.emptySlotHint"] || "Tap an empty slot to add or assign a player."}
            </div>

            {formationRecommendation && (
              <div
                data-testid="formation-recommendation-card"
                className="p-3 rounded-inner bg-primary/10 border border-primary/35 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-bold uppercase tracking-wider text-primary">
                    {t["squad.recommendedFormation"] || "Recommended Formation"}
                  </span>
                  <span className="text-xs font-mono font-black tabular-metric px-2 py-0.5 rounded-badge bg-primary/20 text-primary border border-primary/40">
                    {(t["squad.fitScore"] || "{score}% Fit").replace("{score}", String(formationRecommendation.fitScore))}
                  </span>
                </div>
                <div className="text-sm font-black text-foreground">
                  {formationRecommendation.formationName}
                </div>
                <p className="text-sm text-muted leading-snug copy-clamp">
                  {formationRecommendation.reason}
                </p>
                <button
                  type="button"
                  data-testid="apply-recommended-formation-btn"
                  onClick={handleApplyRecommendedFormation}
                  className="w-full min-h-[44px] px-3 py-1.5 rounded-lg bg-primary text-[var(--on-primary)] font-black text-sm hover:brightness-110 active:scale-[0.98] transition-all touch-manipulation cursor-pointer"
                >
                  {t["squad.applyFormation"] || "Apply Formation"}
                </button>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-white/[0.07] space-y-2">
            <Link href="/simulate" className="block w-full">
              <Button
                variant="primary"
                size="sm"
                className="w-full gap-2 text-sm font-bold min-h-[44px] sm:min-h-0 sm:h-10 bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-400 text-slate-950"
              >
                <Play className="w-4 h-4 fill-current play-icon-optical" />
                <span>{t["squad.simulatePlay"] || t.btnSimulatePlay || "Simulate Play"}</span>
              </Button>
            </Link>
          </div>
        </aside>
      </div>

      {/* Matchday Squad Availability (tap any player to cycle Playing / Sub / Out) */}
      {availabilityRoster.length > 0 && (
        <section
          data-testid="squad-availability-panel"
          aria-label="Matchday Availability"
          className="w-full shrink-0 p-3.5 rounded-card border border-border bg-surface shadow-md space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-foreground">Matchday Availability</h2>
              <span className="text-sm text-muted">
                Tap player to toggle Playing, Sub, or Out
              </span>
            </div>
            <span className="px-2.5 py-1 rounded-control bg-surface-2 border border-border text-sm font-bold text-foreground tabular-metric">
              {availabilityCounts.playing}/{formatCfg.playerCount} Playing • {availabilityCounts.sub}{" "}
              {availabilityCounts.sub === 1 ? "Sub" : "Subs"}
              {availabilityCounts.out > 0 ? ` • ${availabilityCounts.out} Out` : ""}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {availabilityRoster.map((player) => {
              const st = getEffectiveAvailability(player);
              const statusLabel = st === "playing" ? "Playing" : st === "sub" ? "Sub" : "Out";
              return (
                <button
                  key={player.id}
                  type="button"
                  data-testid={`availability-pill-${player.id}`}
                  data-availability-status={st}
                  aria-label={`Set availability for ${player.name}, currently ${statusLabel}`}
                  onClick={() => void handleCyclePlayerAvailability(player.id, st)}
                  className={cn(
                    "min-h-[44px] touch-manipulation inline-flex items-center gap-2 px-3 py-1.5 rounded-control border text-sm font-bold transition-colors cursor-pointer",
                    st === "playing"
                      ? "bg-emerald-700 hover:bg-emerald-800 text-white border-emerald-600"
                      : st === "sub"
                        ? "bg-amber-800 hover:bg-amber-900 text-white border-amber-700"
                        : "bg-rose-800 hover:bg-rose-900 text-white border-rose-700"
                  )}
                >
                  <span>
                    #{player.number} {player.name}
                  </span>
                  <span
                    className={cn(
                      "px-1.5 py-0.5 rounded-badge text-white text-sm font-mono font-black",
                      st === "playing"
                        ? "bg-emerald-900"
                        : st === "sub"
                          ? "bg-amber-950"
                          : "bg-rose-950"
                    )}
                  >
                    {statusLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* First-visit Squad Hint (below pitch so it never shifts pitch CLS) */}
      {squadHintHydrated && !squadHintDismissed && (
        <div
          data-testid="squad-first-visit-hint"
          className="w-full shrink-0 px-3 py-2 rounded-xl bg-emerald-950/80 border border-emerald-400/35 text-xs text-emerald-100 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2"
        >
          <span className="leading-snug">
            Tap or drag players to fill pitch slots, and drag C or VC to assign armbands.
          </span>
          <button
            type="button"
            data-testid="dismiss-squad-hint"
            onClick={dismissSquadHint}
            className="min-h-[44px] sm:min-h-0 px-3 py-1 rounded-control bg-emerald-400 text-slate-950 font-black text-sm shrink-0 hover:bg-emerald-300 active:scale-95 transition-all duration-150 cursor-pointer"
          >
            {t["simulate.dismissHint"] || "Got it"}
          </button>
        </div>
      )}

      {/* Add Player Modal */}
      {addModalOpen && (
        <AddPlayerModal
          isOpen={addModalOpen}
          onClose={() => setAddModalOpen(false)}
          onPlayerAdded={(newPlayer) => {
            const normalized = normalizePlayer(newPlayer, roster.length) as unknown as PlayerRosterItem;
            // Find first empty slot matching player's position (never create a floating token)
            const posUpper = (normalized.position || "").toUpperCase();
            const matchingSlot = placedSlots.find((s) => {
              if (pitchAssignments[s.id]) return false;
              const sl = s.label.toUpperCase();
              if (sl === posUpper) return true;
              if (sl === "CB" && (posUpper === "LCB" || posUpper === "RCB" || posUpper === "CB")) return true;
              if (sl === "ST" && (posUpper === "LST" || posUpper === "RST" || posUpper === "CF" || posUpper === "ST")) return true;
              if (sl === "CM" && (posUpper === "LCM" || posUpper === "RCM" || posUpper === "CM")) return true;
              if (sl === "DM" && (posUpper === "LDM" || posUpper === "RDM" || posUpper === "DM" || posUpper === "CDM")) return true;
              if ((sl === "CAM" || sl === "AM") && (posUpper === "AM" || posUpper === "CAM" || posUpper === "LAM" || posUpper === "RAM")) return true;
              return getPositionGroup(sl) === getPositionGroup(posUpper);
            });

            if (matchingSlot) {
              const assignedPlayer: PlayerRosterItem = {
                ...normalized,
                status: "starter",
                playing: true,
                slotId: matchingSlot.id,
              };
              const nextRoster = [...roster, assignedPlayer];
              const nextAssignments = { ...pitchAssignments, [matchingSlot.id]: assignedPlayer };
              setRoster(nextRoster);
              setPitchAssignments(nextAssignments);
              persistSquadLayout(currentTeamId, formationId, formationName, placedSlots, nextAssignments, nextRoster);
            } else {
              const benchPlayer: PlayerRosterItem = {
                ...normalized,
                status: "bench",
                playing: false,
                slotId: null,
              };
              const nextRoster = [...roster, benchPlayer];
              setRoster(nextRoster);
              persistSquadLayout(currentTeamId, formationId, formationName, placedSlots, pitchAssignments, nextRoster);
            }
          }}
        />
      )}
      {/* 5-second Undo Clear / Bench All Toast */}
      {undoSnapshot && (
        <div
          role="status"
          data-testid="squad-undo-toast"
          className="fixed bottom-16 md:bottom-5 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-1.5rem)] flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-slate-950/95 border border-amber-400/50 shadow-2xl backdrop-blur-xl text-xs text-white transition-all duration-150"
        >
          <span className="font-medium">{undoSnapshot.message}</span>
          <button
            type="button"
            data-testid="squad-undo-btn"
            onClick={handleUndoClear}
            className="min-h-[44px] sm:min-h-0 flex items-center gap-1 px-3 py-1 rounded-lg bg-amber-400 text-slate-950 text-sm font-black hover:bg-amber-300 active:scale-95 transition-all duration-150 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Undo</span>
          </button>
        </div>
      )}
      {/* Empty Squad Print Toast */}
      {printToast && (
        <div
          role="status"
          data-testid="print-squad-toast"
          className="fixed bottom-16 md:bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-slate-950/95 border border-amber-400/50 shadow-2xl backdrop-blur-xl text-xs text-white transition-all duration-150"
        >
          <span className="font-medium">{printToast}</span>
        </div>
      )}
      <GravityOverlay items={gravityItems} onDone={() => setGravityItems([])} />
      <AutoBuildCursors targets={autoBuildTargets} onDone={() => setAutoBuildTargets([])} />
      <BenchClickMomentum />
      <TeamHubDrawer
        isOpen={teamHubOpen}
        onClose={() => setTeamHubOpen(false)}
        teamId={currentTeamId}
        roster={roster}
        formationName={formationName}
        matchFormat={matchFormat}
        starters={squadStartersForShare}
      />
    </div>
  );
}
