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
const KnowYourTeamModal = dynamic(
  () => import("@/components/squad/know-your-team-modal").then((m) => m.KnowYourTeamModal),
  { ssr: false, loading: () => <ModalSpinner /> }
);
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PitchBoardSkeleton } from "@/components/ui/skeleton";
import { TacticalLoader } from "@/components/tactical-loader";
import Link from "next/link";
import { AlertCircle, RefreshCw, UserPlus, Play, Users, Trash2, Layers, ArrowDownToLine, RotateCcw, Printer, Wand2, MessageSquare, MessageCircle, Download } from "lucide-react";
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

function SquadGooeyMoreMenu({
  onSeedXi,
  onPrintSquad,
}: {
  onSeedXi: () => void;
  onPrintSquad: () => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div data-testid="squad-more-actions-pill" className="relative inline-flex items-center">
      <div
        style={{
          transition: "all 380ms cubic-bezier(0.34, 1.56, 0.64, 1)",
        }}
        className="inline-flex items-center rounded-full bg-surface-2 border border-border p-1 shadow-xs"
      >
        <button
          type="button"
          data-testid="squad-more-actions-btn"
          aria-expanded={open}
          aria-label="More squad actions"
          onClick={() => setOpen((v) => !v)}
          className="min-h-[44px] min-w-[44px] px-2.5 rounded-full inline-flex items-center justify-center gap-1 text-sm font-extrabold text-foreground hover:bg-surface-3 touch-manipulation transition-transform duration-300 cursor-pointer"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-current" />
          <span className="w-1.5 h-1.5 rounded-full bg-current" />
          <span className="w-1.5 h-1.5 rounded-full bg-current" />
        </button>

        <div
          style={{
            maxWidth: open ? "280px" : "0px",
            opacity: open ? 1 : 0,
            transform: open ? "translateX(0) scale(1)" : "translateX(-8px) scale(0.9)",
            transition:
              "max-width 380ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms ease, transform 360ms cubic-bezier(0.34, 1.56, 0.64, 1)",
          }}
          className="overflow-hidden flex items-center"
        >
          <div className="flex items-center gap-1.5 pl-1.5 pr-1 whitespace-nowrap">
            <button
              type="button"
              data-testid="squad-seed-xi-btn"
              onClick={() => {
                onSeedXi();
                setOpen(false);
              }}
              className="min-h-[44px] px-3 rounded-full bg-surface hover:bg-surface-3 border border-border text-sm font-semibold text-foreground touch-manipulation cursor-pointer"
            >
              Seed XI
            </button>
            <button
              type="button"
              data-testid="squad-print-btn"
              onClick={() => {
                onPrintSquad();
                setOpen(false);
              }}
              className="min-h-[44px] px-3 rounded-full bg-surface hover:bg-surface-3 border border-border text-sm font-semibold text-foreground touch-manipulation cursor-pointer"
            >
              Print Squad
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function TeamRatingGooeyReveal({
  overall,
  attack,
  midfield,
  defense,
}: {
  overall: number;
  attack: number;
  midfield: number;
  defense: number;
}) {
  const [pinnedOpen, setPinnedOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const isOpen = pinnedOpen || hovered || focused;

  const breakdown = [
    { label: "OVR", value: overall, tid: undefined },
    { label: "ATT", value: attack, tid: "squad-ovr-att" },
    { label: "MID", value: midfield, tid: "squad-ovr-mid" },
    { label: "DEF", value: defense, tid: "squad-ovr-def" },
  ];

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setFocused(false);
        }
      }}
      className="relative inline-flex items-center"
    >
      <div className="inline-flex items-center rounded-full bg-surface-2 border border-border shadow-xs p-1 transition-all duration-300">
        <button
          type="button"
          data-testid="squad-team-rating-pill"
          aria-expanded={isOpen}
          onClick={() => setPinnedOpen((v) => !v)}
          className="min-h-[44px] px-3 rounded-full inline-flex items-center gap-2 text-sm font-bold text-foreground hover:bg-surface-hover touch-manipulation transition-colors cursor-pointer"
        >
          <span>Team Rating</span>
          <span
            data-testid="squad-team-ovr"
            className="px-2 py-0.5 rounded-full bg-emerald-700 text-white text-sm font-extrabold tabular-nums"
          >
            {overall}
          </span>
          <span
            aria-hidden="true"
            style={{
              transform: isOpen ? "rotate(45deg) scale(1.06)" : "rotate(0deg) scale(1)",
              transition: "transform 340ms cubic-bezier(0.34, 1.56, 0.64, 1)",
            }}
            className="w-6 h-6 rounded-full bg-surface border border-border inline-flex items-center justify-center text-sm font-extrabold text-foreground"
          >
            +
          </span>
        </button>

        <div
          data-testid="squad-ovr-bar"
          aria-hidden={!isOpen}
          style={{
            maxWidth: isOpen ? "380px" : "0px",
            opacity: isOpen ? 1 : 0,
            transform: isOpen ? "translateX(0) scale(1)" : "translateX(-10px) scale(0.92)",
            transition:
              "max-width 380ms cubic-bezier(0.22, 1, 0.36, 1), opacity 260ms ease, transform 360ms cubic-bezier(0.34, 1.56, 0.64, 1)",
          }}
          className="overflow-hidden flex items-center"
        >
          <div className="flex items-center gap-1.5 pl-1.5 pr-1 whitespace-nowrap">
            {breakdown.map((item, idx) => (
              <span
                key={item.label}
                data-testid={item.tid}
                style={{
                  transitionDelay: isOpen ? `${idx * 35}ms` : "0ms",
                }}
                className="px-2.5 py-1 rounded-full bg-surface border border-border text-sm font-bold text-foreground tabular-nums transition-all duration-300"
              >
                {item.label} {item.value}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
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
  const [knowYourTeamOpen, setKnowYourTeamOpen] = useState(false);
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
  const [hasSeededOnce, setHasSeededOnce] = useState(false);
  const [unavailableToastOpen, setUnavailableToastOpen] = useState(false);
  const unavailableToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevUnavailableCountRef = useRef(0);

  const triggerUnavailableToast = useCallback(() => {
    if (unavailableToastTimerRef.current) clearTimeout(unavailableToastTimerRef.current);
    setUnavailableToastOpen(true);
    unavailableToastTimerRef.current = setTimeout(() => {
      setUnavailableToastOpen(false);
    }, 8000);
  }, []);

  const dismissUnavailableToast = useCallback(() => {
    if (unavailableToastTimerRef.current) clearTimeout(unavailableToastTimerRef.current);
    setUnavailableToastOpen(false);
  }, []);

  useEffect(() => {
    return () => {
      if (printToastTimerRef.current) clearTimeout(printToastTimerRef.current);
      if (autoBuildMsgTimerRef.current) clearTimeout(autoBuildMsgTimerRef.current);
      if (unavailableToastTimerRef.current) clearTimeout(unavailableToastTimerRef.current);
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
  const [matchdayShared, setMatchdayShared] = useState(false);

  useEffect(() => {
    try {
      setMatchdayShared(sessionStorage.getItem(`meshmat:matchday-shared:${currentTeamId}`) === "1");
    } catch {
      setMatchdayShared(false);
    }
  }, [currentTeamId]);

  const markMatchdayShared = useCallback(() => {
    setMatchdayShared(true);
    try {
      sessionStorage.setItem(`meshmat:matchday-shared:${currentTeamId}`, "1");
    } catch { }
  }, [currentTeamId]);

  const handleExportLineupCard = async () => {
    if (exportingCard) return;
    markMatchdayShared();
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
              if (rec?.status === "out") {
                hydrated[pid] = "out";
              } else if (rec?.status === "playing" || rec?.status === "sub") {
                hydrated[pid] = "playing";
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
        if (rec?.status === "out") {
          nextMap[pid] = "out";
        } else if (rec?.status === "playing" || rec?.status === "sub") {
          nextMap[pid] = "playing";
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
    if (availabilityCounts.out > 0) {
      triggerUnavailableToast();
    }
    const placedById = new Map<string, PlayerRosterItem>();
    roster.forEach((p) => placedById.set(p.id, p));
    Object.values(pitchAssignments).forEach((p) => {
      if (p) placedById.set(p.id, p);
    });
    const allPool = Array.from(placedById.values());
    const availablePool = allPool.filter((p) => getEffectiveAvailability(p) !== "out");
    const { nextAssignments, newlyAssignedSlotIds } = buildOptimalXIFromRoster(
      placedSlots,
      availablePool,
      pitchAssignments,
      availabilityMap
    );
    if (newlyAssignedSlotIds.length === 0) {
      setAutoBuildMessage(
        Object.keys(pitchAssignments).length >= formatCfg.playerCount
          ? `Starting ${formatCfg.label} lineup is already full.`
          : "No available bench players to assign."
      );
      if (autoBuildMsgTimerRef.current) clearTimeout(autoBuildMsgTimerRef.current);
      autoBuildMsgTimerRef.current = setTimeout(() => setAutoBuildMessage(null), 3200);
      return;
    }

    const assignedIds = new Set(Object.values(nextAssignments).map((p) => p.id));
    const nextRoster = allPool.map((p) => {
      if (assignedIds.has(p.id)) {
        return { ...p, status: "starter" as PlayerStatus };
      }
      if (getEffectiveAvailability(p) === "out") {
        return { ...p, status: (p.status === "starter" ? "reserve" : p.status) as PlayerStatus };
      }
      return { ...p, status: "bench" as PlayerStatus };
    });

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
    const eligiblePlayers = allPlayers.filter((p) => getEffectiveAvailability(p) !== "out");
    const { nextAssignments } = buildOptimalXIFromRoster(newSlots, eligiblePlayers, {}, availabilityMap);
    const assignedIds = new Set(Object.values(nextAssignments).map((p) => p.id));
    const nextRoster = allPlayers.map((p) => {
      if (assignedIds.has(p.id)) return { ...p, status: "starter" as PlayerStatus };
      if (getEffectiveAvailability(p) === "out") {
        return { ...p, status: (p.status === "starter" ? "reserve" : p.status) as PlayerStatus };
      }
      return { ...p, status: "bench" as PlayerStatus };
    });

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
    const eligiblePlayers = allPlayers.filter((p) => getEffectiveAvailability(p) !== "out");
    const { nextAssignments } =
      eligiblePlayers.length > 0
        ? buildOptimalXIFromRoster(newSlots, eligiblePlayers, {}, availabilityMap)
        : { nextAssignments: {} as Record<string, PlayerRosterItem> };
    const assignedIds = new Set(Object.values(nextAssignments).map((p) => p.id));
    const nextRoster = allPlayers.map((p) => {
      if (assignedIds.has(p.id)) return { ...p, status: "starter" as PlayerStatus };
      if (getEffectiveAvailability(p) === "out") {
        return { ...p, status: (p.status === "starter" ? "reserve" : p.status) as PlayerStatus };
      }
      return { ...p, status: "bench" as PlayerStatus };
    });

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
    setHasSeededOnce(true);
    if (availabilityCounts.out > 0) {
      triggerUnavailableToast();
    }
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
    (player: PlayerRosterItem): "playing" | "out" => {
      const explicit = availabilityMap[player.id];
      if (explicit === "out") {
        return "out";
      }
      if (explicit === "playing" || explicit === "sub") {
        return "playing";
      }
      if (fieldedPlayerIdSet.has(player.id)) return "playing";
      if (player.status === "reserve" || player.playing === false) return "out";
      return "playing";
    },
    [availabilityMap, fieldedPlayerIdSet]
  );

  const availabilityCounts = useMemo(() => {
    let playing = 0;
    let out = 0;
    for (const p of availabilityRoster) {
      const st = getEffectiveAvailability(p);
      if (st === "playing") playing += 1;
      else out += 1;
    }
    return { playing, out };
  }, [availabilityRoster, getEffectiveAvailability]);

  useEffect(() => {
    if (!loading && Object.keys(pitchAssignments).length >= formatCfg.playerCount) {
      setHasSeededOnce(true);
    }
  }, [loading, pitchAssignments, formatCfg.playerCount]);

  useEffect(() => {
    if (availabilityCounts.out > 0 && availabilityCounts.out !== prevUnavailableCountRef.current) {
      triggerUnavailableToast();
    } else if (availabilityCounts.out === 0) {
      dismissUnavailableToast();
    }
    prevUnavailableCountRef.current = availabilityCounts.out;
  }, [availabilityCounts.out, triggerUnavailableToast, dismissUnavailableToast]);

  const handleSetPlayerAvailability = useCallback(
    async (playerId: string, nextStatus: "playing" | "out") => {
      setAvailabilityMap((prev) => {
        if (prev[playerId] === nextStatus) return prev;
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
          const normalized: "playing" | "out" = res.record.status === "out" ? "out" : "playing";
          setAvailabilityMap((prev) => ({
            ...prev,
            [playerId]: normalized,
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
    setHasSeededOnce(false);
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

      {/* COMPACT TOP HUD STRIP */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-border/60">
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
          {/* SIMULATE PLAY PRIMARY CTA */}
          <Link
            href="/simulate"
            data-testid="squad-simulate-btn"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-control bg-amber-500/20 hover:bg-amber-500/30 border-2 border-amber-400 text-amber-950 dark:text-amber-100 font-extrabold text-sm shadow-[0_0_16px_rgba(245,158,11,0.28)] touch-manipulation transition-all"
          >
            <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t["squad.simulatePlay"] || t.btnSimulatePlay || "Simulate Play"}</span>
          </Link>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            data-testid="team-hub-open-btn"
            aria-label="Open Team Chat and Weekly Log"
            onClick={() => setTeamHubOpen(true)}
            className="gap-1.5 text-sm font-bold min-h-[44px] sm:min-h-0 sm:h-9 px-2.5 touch-manipulation"
          >
            <MessageSquare className="w-3.5 h-3.5 text-primary" />
            <span className="hidden sm:inline">Team Chat</span>
          </Button>

          <button
            type="button"
            data-testid="know-your-team-btn"
            onClick={() => setKnowYourTeamOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-control text-sm font-semibold touch-manipulation bg-surface-2 hover:bg-surface-hover text-foreground border border-border transition-colors cursor-pointer"
          >
            <Users className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
            <span>Know Your Team</span>
          </button>

          {hasActiveTeam && squadWhatsAppHref && Object.keys(pitchAssignments).length >= formatCfg.playerCount && !matchdayShared && (
            <span
              data-testid="squad-lineup-ready-cue"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-control bg-surface-2/80 border border-primary/40 text-sm font-semibold text-foreground"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
              <span>Lineup Ready — Share to WhatsApp</span>
            </span>
          )}

          {hasActiveTeam && squadWhatsAppHref && (
            <a
              href={squadWhatsAppHref}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="squad-whatsapp-share-btn"
              aria-label="Share on WhatsApp"
              title="Share lineup on WhatsApp"
              onClick={markMatchdayShared}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-9 px-3 rounded-control border border-emerald-600/80 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold shadow-sm transition-colors touch-manipulation"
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
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] sm:min-h-0 sm:h-9 px-3 rounded-control border border-border bg-surface-2 hover:bg-surface-hover text-foreground text-sm font-bold transition-colors touch-manipulation cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>{exportingCard ? "Exporting..." : "Download Card"}</span>
          </button>

          <Button
            variant="ghost"
            size="sm"
            aria-label="Sync team roster"
            onClick={() => fetchSquadData(currentTeamId)}
            className="gap-1 text-sm text-muted hover:text-foreground min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-9 px-2 border-transparent hover:bg-transparent"
            title="Sync team roster & layout"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sync</span>
          </Button>
        </div>
      </div>

      {/* Auth / Error Warning (if any) */}
      {(authHydrated && (!session?.team || error?.includes("401") || error?.toLowerCase().includes("session") || error?.toLowerCase().includes("auth"))) ? (
        <div className="shrink-0 p-3 rounded-xl border border-border bg-surface-2/80 text-foreground flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-warn shrink-0" />
            <div className="text-sm text-foreground font-medium">
              Team session inactive — join or try demo
            </div>
          </div>
          <Link href="/">
            <Button variant="primary" size="sm" className="gap-1 text-sm font-semibold min-h-[44px] sm:min-h-0 sm:h-8 px-2.5">
              <span>Try Demo</span>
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

      {/* Compact Squad Overview Strip */}
      {(() => {
        const ov = computeSquadOverview(placedSlots, pitchAssignments);
        const filledCount = Object.keys(pitchAssignments).length;
        const totalCount = formatCfg.playerCount;
        return (
          <div
            data-testid="squad-overview-panel"
            className="w-full shrink-0 py-2 border-b border-border/60 flex flex-wrap items-center justify-between gap-3 text-sm font-mono tabular-nums"
          >
            <TeamRatingGooeyReveal
              overall={ov.teamOverall}
              attack={ov.att}
              midfield={ov.mid}
              defense={ov.def}
            />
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
              className="px-3 py-1 rounded-control border bg-surface-2 text-foreground border-border text-sm font-bold tabular-metric inline-flex items-center gap-2"
            >
              <span>{availabilityCounts.playing} Playing</span>
              <span>{availabilityCounts.out} Out</span>
            </div>
            {filledCount < totalCount && (
              <div
                data-testid="squad-pitch-progress-pill"
                className="inline-flex items-center gap-2.5 px-3 py-1 rounded-full bg-surface-2/80 border border-border text-sm font-sans font-semibold text-foreground"
              >
                <span className="tabular-metric">
                  {filledCount}/{totalCount} Pitch Slots Filled
                </span>
                <span className="w-16 h-1 rounded-full bg-border overflow-hidden shrink-0" aria-hidden="true">
                  <span
                    className="block h-full bg-emerald-700 rounded-full transition-all duration-300"
                    style={{ width: `${Math.round((filledCount / totalCount) * 100)}%` }}
                  />
                </span>
              </div>
            )}
            {squadHintHydrated && !squadHintDismissed && (
              <div
                data-testid="squad-first-visit-hint"
                className="inline-flex flex-wrap sm:flex-nowrap items-center gap-2 px-3 py-1.5 rounded-xl bg-surface-2/80 border border-border text-sm font-sans text-foreground"
              >
                <span className="leading-snug">
                  Tap or drag players to fill pitch slots, and drag C or VC to assign armbands.
                </span>
                <button
                  type="button"
                  data-testid="dismiss-squad-hint"
                  onClick={dismissSquadHint}
                  className="min-h-[44px] sm:min-h-0 px-2.5 py-1 rounded-control bg-surface border border-border hover:bg-surface-hover text-foreground font-bold text-sm shrink-0 transition-colors cursor-pointer touch-manipulation"
                >
                  {t["simulate.dismissHint"] || "Got it"}
                </button>
              </div>
            )}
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
        <aside className="w-full lg:w-[240px] shrink-0 flex flex-col justify-between pt-3 lg:pt-0 lg:pl-4 border-t lg:border-t-0 lg:border-l border-border/60 overflow-y-auto space-y-3">
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-border/60">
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

            {/* Match Format (switcher only in unassigned/sandbox mode) */}
            {!hasActiveTeam && (
              <div className="space-y-1.5">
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
              </div>
            )}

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

            {/* Action Buttons: Seed Squad, Auto-build & Bench All */}
            <div className="space-y-2 pt-1">
              {!hasSeededOnce ? (
                <ClickMomentum className="w-full">
                  <button
                    type="button"
                    data-testid="seed-xi-btn"
                    onClick={handleAutoBuild}
                    className={cn(
                      "w-full min-h-[44px] h-11 px-4 rounded-control text-sm transition-colors duration-150 flex items-center justify-center gap-2 cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                      hasActiveTeam && squadWhatsAppHref
                        ? "bg-surface-2 hover:bg-surface-hover text-foreground border border-border font-bold"
                        : "bg-emerald-700 hover:bg-emerald-800 text-white border border-emerald-600/80 font-semibold shadow-sm"
                    )}
                  >
                    <Users className="w-4 h-4" />
                    <span>{matchFormat === "11v11" ? (t["squad.seedXi"] || "Seed XI") : `Seed ${formatCfg.label}`}</span>
                  </button>
                </ClickMomentum>
              ) : (
                <div className="flex items-center justify-end">
                  <SquadGooeyMoreMenu
                    onSeedXi={handleAutoBuild}
                    onPrintSquad={() => void handlePrintSquad()}
                  />
                </div>
              )}

              <button
                type="button"
                data-testid="auto-build-btn"
                onClick={handleAutoBuildFromBench}
                disabled={roster.length === 0 && Object.keys(pitchAssignments).length === 0}
                className="w-full min-h-[44px] sm:min-h-0 sm:h-10 px-4 rounded-control border border-border bg-surface-2 hover:bg-surface-hover text-foreground font-bold text-sm transition-colors duration-150 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed touch-manipulation focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Wand2 className="w-3.5 h-3.5 text-accent" />
                <span>{t["squad.autoBuild"] || "Auto-build"}</span>
              </button>

              {autoBuildMessage && (
                <p
                  role="status"
                  data-testid="auto-build-message"
                  className="text-sm font-medium text-warn px-1"
                >
                  {autoBuildMessage}
                </p>
              )}

              <button
                type="button"
                onClick={handleBenchAll}
                disabled={Object.keys(pitchAssignments).length === 0}
                className="w-full min-h-[44px] sm:min-h-0 sm:h-10 px-4 rounded-control border border-border bg-surface-2 hover:bg-surface-hover text-foreground font-semibold text-sm transition-colors duration-150 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed touch-manipulation focus-visible:ring-2 focus-visible:ring-primary"
              >
                <ArrowDownToLine className="w-3.5 h-3.5 text-warn" />
                <span>{t["squad.benchAll"] || "Bench All"}</span>
              </button>

              {!hasSeededOnce && (
                <button
                  type="button"
                  data-testid="print-squad-btn"
                  onClick={() => void handlePrintSquad()}
                  className="w-full min-h-[44px] sm:min-h-0 sm:h-10 px-4 rounded-control border border-border bg-surface-2 hover:bg-surface-hover text-foreground font-semibold text-sm transition-colors duration-150 flex items-center justify-center gap-2 cursor-pointer touch-manipulation focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Printer className="w-3.5 h-3.5 text-primary" />
                  <span>{t["squad.printSquad"] || "Print squad"}</span>
                </button>
              )}
            </div>

            {formationRecommendation && (
              <div
                data-testid="formation-recommendation-card"
                className="pt-3 border-t border-border/60 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-bold text-primary">
                    {t["squad.recommendedFormation"] || "Recommended Formation"}
                  </span>
                  <span className="text-xs font-mono font-black tabular-metric px-2 py-0.5 rounded-badge bg-primary/15 text-primary border border-primary/40">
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
                  className="w-full min-h-[44px] px-3 py-1.5 rounded-lg bg-surface-2 border border-border hover:border-primary/60 text-foreground font-bold text-sm transition-colors touch-manipulation cursor-pointer"
                >
                  {t["squad.applyFormation"] || "Apply Formation"}
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Matchday Squad Availability (Symmetrical 2-state Playing / Out Grid) */}
      {availabilityRoster.length > 0 && (
        <section
          data-testid="squad-availability-panel"
          aria-label="Matchday Availability"
          className="w-full shrink-0 pt-4 border-t border-border/60 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-foreground">Matchday Availability</h2>
            <div className="px-3 py-1 rounded-control bg-surface-2 border border-border text-sm font-bold text-foreground tabular-metric inline-flex items-center gap-3">
              <span className="text-emerald-700 dark:text-emerald-300">
                {availabilityCounts.playing} Playing
              </span>
              <span className="text-rose-700 dark:text-rose-300">
                {availabilityCounts.out} Out
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {availabilityRoster.map((player) => {
              const st = getEffectiveAvailability(player);
              const isPlaying = st === "playing";
              return (
                <div
                  key={player.id}
                  data-testid={`availability-pill-${player.id}`}
                  data-availability-status={st}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-surface-2 border border-border"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-full overflow-hidden border border-border bg-surface shrink-0 flex items-center justify-center">
                      {!isGeneratedAvatarUrl(player.avatarUrl) ? (
                        <img
                          src={player.avatarUrl}
                          alt={player.name}
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <InitialsAvatar name={player.name} size={40} className="w-full h-full" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-foreground truncate">
                        #{player.number} {player.name}
                      </div>
                      <span className="inline-block px-2 py-0.5 rounded-badge bg-surface border border-border text-sm font-mono font-semibold text-muted">
                        {player.position}
                      </span>
                    </div>
                  </div>

                  <div
                    role="group"
                    aria-label={`Availability for ${player.name}`}
                    className="inline-flex items-center rounded-full bg-surface border border-border p-1 shrink-0"
                  >
                    <button
                      type="button"
                      aria-pressed={isPlaying}
                      onClick={() => void handleSetPlayerAvailability(player.id, "playing")}
                      className={cn(
                        "min-h-[44px] px-3 rounded-full text-sm font-semibold transition-colors touch-manipulation cursor-pointer",
                        isPlaying
                          ? "bg-emerald-700 text-white shadow-xs"
                          : "text-foreground hover:bg-surface-hover"
                      )}
                    >
                      Playing
                    </button>
                    <button
                      type="button"
                      aria-pressed={!isPlaying}
                      onClick={() => void handleSetPlayerAvailability(player.id, "out")}
                      className={cn(
                        "min-h-[44px] px-3 rounded-full text-sm font-semibold transition-colors touch-manipulation cursor-pointer",
                        !isPlaying
                          ? "bg-rose-700 text-white shadow-xs"
                          : "text-foreground hover:bg-surface-hover"
                      )}
                    >
                      Out
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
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
          className="fixed bottom-16 md:bottom-5 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-1.5rem)] flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-surface border border-border shadow-2xl backdrop-blur-xl text-sm text-foreground transition-all duration-150"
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
      {/* 8-Second Blue Auto-Dismiss Toast for Unavailable Players */}
      {unavailableToastOpen && availabilityCounts.out > 0 && (
        <div
          role="status"
          aria-live="polite"
          data-testid="squad-unavailable-notice"
          className="fixed top-16 right-4 z-40 max-w-sm rounded-xl bg-blue-700 text-white border border-blue-400/60 shadow-xl px-4 py-3 flex items-center justify-between gap-3"
        >
          <span className="text-sm font-semibold text-white">
            {availabilityCounts.out}{" "}
            {availabilityCounts.out === 1
              ? "player is unavailable and excluded from Auto-Build"
              : "players are unavailable and excluded from Auto-Build"}
          </span>
          <button
            type="button"
            data-testid="squad-unavailable-dismiss-btn"
            aria-label="Dismiss notification"
            onClick={dismissUnavailableToast}
            className="min-h-[44px] min-w-[44px] rounded-lg inline-flex items-center justify-center text-white hover:bg-blue-800 text-sm font-bold transition-colors touch-manipulation cursor-pointer shrink-0"
          >
            ×
          </button>
        </div>
      )}
      {/* Empty Squad Print Toast */}
      {printToast && (
        <div
          role="status"
          data-testid="print-squad-toast"
          className="fixed bottom-16 md:bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-surface border border-border shadow-2xl backdrop-blur-xl text-sm text-foreground transition-all duration-150"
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
      {knowYourTeamOpen && (
        <KnowYourTeamModal
          isOpen={knowYourTeamOpen}
          onClose={() => setKnowYourTeamOpen(false)}
          placedSlots={placedSlots}
          pitchAssignments={pitchAssignments}
          matchFormat={matchFormat}
          formationName={formationName}
          teamName={session?.team?.name || "Squad"}
          availabilityMap={availabilityMap}
        />
      )}
    </div>
  );
}
