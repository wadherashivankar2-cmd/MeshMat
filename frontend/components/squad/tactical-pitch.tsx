"use client";

import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
import { Formation, FormationSlot, FORMATIONS, DEFAULT_FORMATION_ID } from "@/lib/formations";
import { getFormatConfig, normalizeMatchFormat, type MatchFormat } from "@/lib/formats";
import { PlayerRosterItem, PlayerStatus } from "@/lib/api";
import dynamic from "next/dynamic";
import { PitchSlot } from "./pitch-slot";
import { InitialsAvatar, isGeneratedAvatarUrl } from "@/components/avatars/initials-avatar";
import { PitchPatternSvg } from "@/components/avatars/pitch-pattern";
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

const Player3DCard = dynamic(
  () => import("./player-3d-card").then((m) => m.Player3DCard),
  { ssr: false, loading: () => <ModalSpinner /> }
);
const AssignSlotModal = dynamic(
  () => import("@/components/modals/assign-slot-modal").then((m) => m.AssignSlotModal),
  { ssr: false, loading: () => <ModalSpinner /> }
);
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Zap,
  Trash2,
  ChevronDown,
  ChevronUp,
  Check,
  Users,
  UserPlus,
  Shield,
  Layers,
  ArrowRight,
  ArrowDownToLine,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useIsPortraitPitch, toLogicalCoords } from "@/components/pitch-utils";
import { getPlayerInitials, getAvatarColorClass } from "@/lib/neutral-squad";
import { overallRating, toEnginePlayer } from "@/lib/engine";
import { useBlueprintReveal } from "@/components/fx/blueprint-reveal";
import { prefersReducedMotion } from "@/components/fx/reduced-motion";
import { FX_STRINGS } from "@/components/fx/strings";
import { useAppStore } from "@/lib/app-store";

import { FlipCard } from "@/components/fx/flip-card";
import { computeManagerFit, formatManagerFit, MANAGER_FIT_LABEL } from "@/lib/manager-fit";

export interface TacticalPitchProps {
  roster: PlayerRosterItem[];
  pitchAssignments: Record<string, PlayerRosterItem>; // slotId -> player
  selectedSlotId: string | null;
  onSelectSlot: (slotId: string | null) => void;
  onAssignPlayerToSlot: (slotId: string, player: PlayerRosterItem) => void;
  onSwapSlots: (sourceSlotId: string, targetSlotId: string) => void;
  onRemovePlayerFromSlot: (slotId: string) => void;
  onAutoFill: () => void;
  onClearPitch: () => void;
  onCreateAndAssignPlayer: (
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
  ) => Promise<void>;
  onOpenAddPlayerModal: () => void;
  onUpdatePlayer?: (player: PlayerRosterItem) => void;
  onDeletePlayer?: (playerId: string) => void;
  dynamicFormationName?: string;
  onFormationChange?: (name: string) => void;
  formationId?: string;
  placedSlots?: FormationSlot[];
  onFormationSelect?: (formationId: string, slots: FormationSlot[]) => void;
  onSlotsChange?: (slots: FormationSlot[], formationName: string) => void;
  onAssignArmband?: (playerId: string, role: "captain" | "vice_captain") => void;
  activeArmbandAssignRole?: "captain" | "vice_captain" | null;
  matchFormat?: MatchFormat;
}

/**
 * Infer tactical role and label based on pitch (x, y) coordinates:
 * x: 0 (GK) -> 100 (Opponent Goal)
 * y: 0 (Left sideline) -> 100 (Right sideline)
 */
export function inferTacticalRole(x: number, y: number): { label: string; role: string; zone: "gk" | "def" | "dm" | "mid" | "att" } {
  if (x < 20) {
    return { label: "GK", role: "Goalkeeper", zone: "gk" };
  }
  // Defensive zone (x: 20-36.9%)
  if (x >= 20 && x < 37) {
    if (y < 28) return { label: "LB", role: "Left Back", zone: "def" };
    if (y > 72) return { label: "RB", role: "Right Back", zone: "def" };
    if (y <= 50) return { label: "LCB", role: "Left Centre Back", zone: "def" };
    return { label: "RCB", role: "Right Centre Back", zone: "def" };
  }
  // Defensive-mid zone (x: 37-47.9%)
  if (x >= 37 && x < 48) {
    if (y < 26) return { label: "LWB", role: "Left Wing-Back", zone: "dm" };
    if (y > 74) return { label: "RWB", role: "Right Wing-Back", zone: "dm" };
    if (y < 46) return { label: "LDM", role: "Left Defensive Mid", zone: "dm" };
    if (y > 54) return { label: "RDM", role: "Right Defensive Mid", zone: "dm" };
    return { label: "DM", role: "Defensive Anchor", zone: "dm" };
  }
  // Midfield zone (x: 48-64.9%)
  if (x >= 48 && x < 65) {
    if (y < 26) return { label: "LM", role: "Left Midfielder", zone: "mid" };
    if (y > 74) return { label: "RM", role: "Right Midfielder", zone: "mid" };
    if (x > 57) {
      if (y < 44) return { label: "LAM", role: "Left Attacking Mid", zone: "mid" };
      if (y > 56) return { label: "RAM", role: "Right Attacking Mid", zone: "mid" };
      return { label: "AM", role: "Central Attacking Mid", zone: "mid" };
    }
    if (y < 46) return { label: "LCM", role: "Left Central Mid", zone: "mid" };
    if (y > 54) return { label: "RCM", role: "Right Central Mid", zone: "mid" };
    return { label: "CM", role: "Central Midfielder", zone: "mid" };
  }
  // Attacking zone (x >= 65%)
  if (y < 30) return { label: "LW", role: "Left Winger", zone: "att" };
  if (y > 70) return { label: "RW", role: "Right Winger", zone: "att" };
  if (y < 46) return { label: "LF", role: "Left Forward", zone: "att" };
  if (y > 54) return { label: "RF", role: "Right Forward", zone: "att" };
  return { label: "ST", role: "Striker", zone: "att" };
}

/**
 * Dynamically infer formation string from outfield slots coordinates:
 */
export function inferFormationName(slots: FormationSlot[]): string {
  const outfield = slots.filter((s) => s.x >= 18);
  if (outfield.length === 0) return "Custom";

  let def = 0;
  let dm = 0;
  let mid = 0;
  let att = 0;

  for (const s of outfield) {
    if (s.x < 37) def++;
    else if (s.x < 48) dm++;
    else if (s.x < 65) mid++;
    else att++;
  }

  if (dm > 0) {
    return `${def}-${dm}-${mid}-${att}`;
  }
  return `${def}-${mid}-${att}`;
}

export function TacticalPitch({
  roster,
  pitchAssignments,
  selectedSlotId,
  onSelectSlot,
  onAssignPlayerToSlot,
  onSwapSlots,
  onRemovePlayerFromSlot,
  onAutoFill,
  onClearPitch,
  onCreateAndAssignPlayer,
  onOpenAddPlayerModal,
  onUpdatePlayer,
  onDeletePlayer,
  dynamicFormationName: externalFormationName,
  onFormationChange,
  formationId: externalFormationId,
  placedSlots: externalPlacedSlots,
  onFormationSelect,
  onSlotsChange,
  onAssignArmband,
  activeArmbandAssignRole,
  matchFormat = "11v11",
}: TacticalPitchProps) {
  const normalizedFormat = normalizeMatchFormat(matchFormat);
  const formatCfg = getFormatConfig(normalizedFormat);
  const availableFormations = React.useMemo<Formation[]>(() => {
    if (normalizedFormat === "11v11") {
      return Object.values(FORMATIONS);
    }
    return formatCfg.formations.map((f) => ({
      id: f.id,
      name: f.name,
      category: "4 at the back" as const,
      description: f.description,
      slots: f.slots.map((s) => ({ id: s.id, label: s.label, role: s.role, x: s.x, y: s.y })),
    }));
  }, [normalizedFormat, formatCfg.formations]);
  const pitchL = formatCfg.pitchLengthM;
  const pitchW = formatCfg.pitchWidthM;
  const { selectedManager } = useAppStore();
  const [activeFormationId, setActiveFormationId] = useState<string>(
    externalFormationId || (normalizedFormat === "11v11" ? DEFAULT_FORMATION_ID : formatCfg.defaultFormationId)
  );
  const [formationPickerOpen, setFormationPickerOpen] = useState(false);

  // Placed slots state allowing free-form coordinates
  const [placedSlots, setPlacedSlots] = useState<FormationSlot[]>(() =>
    externalPlacedSlots && externalPlacedSlots.length > 0
      ? externalPlacedSlots.map((s) => ({ ...s }))
      : FORMATIONS[DEFAULT_FORMATION_ID].slots.map((s) => ({ ...s }))
  );
  const [internalFormationName, setInternalFormationName] = useState<string>(
    externalFormationName || FORMATIONS[DEFAULT_FORMATION_ID].name
  );
  const [isBenchDragOver, setIsBenchDragOver] = useState(false);
  const [benchOpen, setBenchOpen] = useState(false);
  const [draggedPlayer, setDraggedPlayer] = useState<PlayerRosterItem | null>(null);
  const [activeDrag, setActiveDrag] = useState<
    | { kind: "pitch_slot"; sourceSlotId: string; player: PlayerRosterItem }
    | { kind: "roster_player"; player: PlayerRosterItem }
    | null
  >(null);
  const [dragCursor, setDragCursor] = useState<{ x: number; y: number } | null>(null);
  const [hoveredDropSlotId, setHoveredDropSlotId] = useState<string | null>(null);
  const [selectedBenchPlayer, setSelectedBenchPlayer] = useState<PlayerRosterItem | null>(null);
  const suppressNextClickRef = useRef(false);
  const isPortrait = useIsPortraitPitch();
  const blueprintActive = useBlueprintReveal();
  const [flipHintVisible, setFlipHintVisible] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || prefersReducedMotion()) return;
    try {
      if (window.localStorage.getItem(FX_STRINGS.flipCard.flipHintKey) === "1") {
        return;
      }
      window.localStorage.setItem(FX_STRINGS.flipCard.flipHintKey, "1");
    } catch {
      return;
    }
    setFlipHintVisible(true);
    const timer = window.setTimeout(() => setFlipHintVisible(false), 4500);
    return () => window.clearTimeout(timer);
  }, []);

  const dismissFlipHint = () => setFlipHintVisible(false);
  const pitchBoxContainerRef = useRef<HTMLDivElement>(null);
  const [pitchBoxSize, setPitchBoxSize] = useState<{ width: number; height: number } | null>(null);

  const useIsoLayout = typeof window !== "undefined" ? useLayoutEffect : useEffect;

  useIsoLayout(() => {
    if (window.innerWidth >= 768) {
      setBenchOpen(true);
    }
  }, []);

  useIsoLayout(() => {
    const el = pitchBoxContainerRef.current;
    if (!el) return;
    const updateSize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w <= 0 || h <= 0) return;
      const ratio = isPortrait ? pitchW / pitchL : pitchL / pitchW;
      if (w / h > ratio) {
        setPitchBoxSize({ width: Math.floor(h * ratio), height: Math.floor(h) });
      } else {
        setPitchBoxSize({ width: Math.floor(w), height: Math.floor(w / ratio) });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isPortrait, pitchL, pitchW]);

  useEffect(() => {
    if (externalFormationId) {
      setActiveFormationId(externalFormationId);
    }
  }, [externalFormationId]);

  useEffect(() => {
    if (externalPlacedSlots && externalPlacedSlots.length > 0) {
      setPlacedSlots(externalPlacedSlots);
    }
  }, [externalPlacedSlots]);

  useEffect(() => {
    if (externalFormationName) {
      setInternalFormationName(externalFormationName);
    }
  }, [externalFormationName]);

  const displayFormationName = externalFormationName || internalFormationName;

  // 3D Card modal state (keep last non-null refs so exit animations render cleanly)
  const [cardPlayer, setCardPlayer] = useState<{ player: PlayerRosterItem; slotLabel: string } | null>(null);
  const lastCardPlayerRef = useRef<{ player: PlayerRosterItem; slotLabel: string } | null>(null);
  if (cardPlayer) lastCardPlayerRef.current = cardPlayer;
  const activeCardPlayer = cardPlayer ?? lastCardPlayerRef.current;

  // Assign slot modal state
  const [assigningSlot, setAssigningSlot] = useState<FormationSlot | null>(null);
  const lastAssigningSlotRef = useRef<FormationSlot | null>(null);
  if (assigningSlot) lastAssigningSlotRef.current = assigningSlot;
  const activeAssigningSlot = assigningSlot ?? lastAssigningSlotRef.current;

  // Prefetch modal chunks during idle after render
  useEffect(() => {
    const w = window as unknown as {
      requestIdleCallback?: (cb: () => void) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const prefetch = () => {
      void import("./player-3d-card");
      void import("@/components/modals/assign-slot-modal");
    };
    if (typeof w.requestIdleCallback === "function") {
      const id = w.requestIdleCallback(prefetch);
      return () => w.cancelIdleCallback?.(id);
    }
    const tid = setTimeout(prefetch, 200);
    return () => clearTimeout(tid);
  }, []);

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

  const pitchRef = useRef<HTMLDivElement>(null);

  const activeFormation =
    availableFormations.find((f) => f.id === activeFormationId) || availableFormations[0];
  const assignedCount = Object.keys(pitchAssignments).length;
  const assignedPlayerIds = new Set(Object.values(pitchAssignments).map((p) => p.id));
  const unassignedPlayers = roster.filter((p) => !assignedPlayerIds.has(p.id));

  // Formations dropdown grouping
  const formationsByCategory = availableFormations.reduce<Record<string, Formation[]>>((acc, f) => {
    if (!acc[f.category]) acc[f.category] = [];
    acc[f.category].push(f);
    return acc;
  }, {});

  // Handle formation preset switch from templates
  const handleSelectPresetFormation = (presetId: string) => {
    const preset = availableFormations.find((f) => f.id === presetId);
    if (!preset) return;
    setActiveFormationId(presetId);
    const newSlots = preset.slots.map((s) => ({ ...s }));
    setPlacedSlots(newSlots);
    setInternalFormationName(preset.name);
    if (onFormationChange) onFormationChange(preset.name);
    if (onFormationSelect) onFormationSelect(presetId, newSlots);
    setFormationPickerOpen(false);
  };

  const handleSlotClick = (slot: FormationSlot) => {
    if (suppressNextClickRef.current) return;
    const player = pitchAssignments[slot.id];
    if (activeArmbandAssignRole && player) {
      onAssignArmband?.(player.id, activeArmbandAssignRole);
      return;
    }
    if (selectedBenchPlayer) {
      onAssignPlayerToSlot(slot.id, selectedBenchPlayer);
      setSelectedBenchPlayer(null);
      onSelectSlot(null);
      return;
    }
    if (selectedSlotId && selectedSlotId !== slot.id && pitchAssignments[selectedSlotId]) {
      onSwapSlots(selectedSlotId, slot.id);
      onSelectSlot(null);
      return;
    }
    if (player) {
      if (selectedSlotId === slot.id) {
        setCardPlayer({ player, slotLabel: slot.label });
      } else {
        onSelectSlot(slot.id);
      }
    } else {
      onSelectSlot(slot.id);
      setAssigningSlot(slot);
    }
  };

  const startPointerDrag = (
    e: React.PointerEvent,
    payload:
      | { kind: "pitch_slot"; sourceSlotId: string; player: PlayerRosterItem }
      | { kind: "roster_player"; player: PlayerRosterItem }
  ) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const targetEl = e.currentTarget as HTMLElement;
    let dragging = false;

    const findDropTargets = (clientX: number, clientY: number) => {
      const els = document.elementsFromPoint(clientX, clientY);
      let slotId: string | null = null;
      let overBench = false;
      let overPitch = false;
      for (const el of els) {
        const htmlEl = el as HTMLElement;
        if (!slotId) {
          const direct = htmlEl.dataset?.dropSlotId;
          const closestSlot =
            !direct && typeof htmlEl.closest === "function"
              ? htmlEl.closest<HTMLElement>("[data-drop-slot-id]")?.dataset?.dropSlotId
              : undefined;
          if (direct) slotId = direct;
          else if (closestSlot) slotId = closestSlot;
        }
        if (
          htmlEl.dataset?.dropBench === "true" ||
          (typeof htmlEl.closest === "function" && Boolean(htmlEl.closest("[data-drop-bench='true']")))
        ) {
          overBench = true;
        }
        if (
          htmlEl.dataset?.dropPitch === "true" ||
          (typeof htmlEl.closest === "function" && Boolean(htmlEl.closest("[data-drop-pitch='true']")))
        ) {
          overPitch = true;
        }
      }
      return { slotId, overBench, overPitch };
    };

    const onMove = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
      if (!dragging && dist > 6) {
        dragging = true;
        suppressNextClickRef.current = true;
        onSelectSlot(null);
        setSelectedBenchPlayer(null);
        setActiveDrag(payload);
        setDraggedPlayer(payload.player);
      }
      if (!dragging) return;

      if (ev.clientY < 60) window.scrollBy(0, -12);
      else if (ev.clientY > window.innerHeight - 60) window.scrollBy(0, 12);

      setDragCursor({ x: ev.clientX, y: ev.clientY });
      const { slotId, overBench } = findDropTargets(ev.clientX, ev.clientY);
      setHoveredDropSlotId(slotId);
      setIsBenchDragOver(payload.kind === "pitch_slot" && overBench);
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      setActiveDrag(null);
      setDragCursor(null);
      setHoveredDropSlotId(null);
      setIsBenchDragOver(false);
      setDraggedPlayer(null);
      if (dragging) {
        onSelectSlot(null);
        setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 120);
      }
    };

    const onUp = (ev: PointerEvent) => {
      if (dragging) {
        const { slotId, overBench, overPitch } = findDropTargets(ev.clientX, ev.clientY);
        if (slotId) {
          if (payload.kind === "pitch_slot" && payload.sourceSlotId !== slotId) {
            onSwapSlots(payload.sourceSlotId, slotId);
          } else if (payload.kind === "roster_player") {
            onAssignPlayerToSlot(slotId, payload.player);
          }
        } else if (overBench && payload.kind === "pitch_slot") {
          onRemovePlayerFromSlot(payload.sourceSlotId);
        } else if (overPitch && payload.kind === "pitch_slot" && pitchRef.current) {
          const rect = pitchRef.current.getBoundingClientRect();
          const rawDx = ((ev.clientX - rect.left) / rect.width) * 100;
          const rawDy = ((ev.clientY - rect.top) / rect.height) * 100;
          const logical = toLogicalCoords(rawDx, rawDy, isPortrait);
          let dropX = Math.max(5, Math.min(95, Math.round(logical.x * 10) / 10));
          let dropY = Math.max(5, Math.min(95, Math.round(logical.y * 10) / 10));
          const sourceSlotId = payload.sourceSlotId;
          for (const other of placedSlots) {
            if (other.id === sourceSlotId) continue;
            const dx = dropX - other.x;
            const dy = dropY - other.y;
            const d = Math.hypot(dx, dy);
            if (d < 9) {
              const angle = d > 0.01 ? Math.atan2(dy, dx) : 0;
              dropX = Math.max(5, Math.min(95, Math.round((other.x + Math.cos(angle) * 9.5) * 10) / 10));
              dropY = Math.max(5, Math.min(95, Math.round((other.y + Math.sin(angle) * 9.5) * 10) / 10));
            }
          }
          const roleInfo = inferTacticalRole(dropX, dropY);
          setPlacedSlots((prev) => {
            const next = prev.map((s) =>
              s.id === sourceSlotId ? { ...s, x: dropX, y: dropY, label: roleInfo.label, role: roleInfo.role } : s
            );
            const inferred = inferFormationName(next);
            const matchingPreset = availableFormations.find(
              (f) => f.id === inferred || f.name.toLowerCase().startsWith(inferred.toLowerCase())
            );
            const newName = matchingPreset ? matchingPreset.name : `${inferred} Adaptive`;
            setInternalFormationName(newName);
            if (onFormationChange) onFormationChange(newName);
            if (onSlotsChange) onSlotsChange(next, newName);
            return next;
          });
        }
      }
      cleanup();
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  return (
    <div className="relative w-full h-full flex flex-col justify-between overflow-hidden">
      {/* 85% STADIUM PITCH CONTAINER FRAMED BY GENERATED PITCH PATTERN */}
      <div
        className="relative w-full flex-1 min-h-0 rounded-card overflow-hidden border border-white/20 shadow-[0_25px_65px_rgba(0,0,0,0.85)] flex flex-col justify-between bg-gradient-to-b from-[#06130b] via-emerald-950/50 to-[#06130b]"
      >
        {backdropReady && (
          <PitchPatternSvg className="absolute inset-0 w-full h-full -z-10 pointer-events-none opacity-45" />
        )}
        {/* Tuned overlay vignette: bg-slate-950/45 with soft edge gradient so stadium arch, crowd & sky are unmistakably visible */}
        <div className="absolute inset-0 bg-slate-950/45 pointer-events-none" />
        <div className="absolute inset-0 [background:radial-gradient(ellipse_at_center,transparent_35%,rgba(2,6,23,0.7)_100%)] pointer-events-none" />

        {/* COMPACT FLOATING GLASS HUD TOP BAR (Single formation control lives in side panel) */}
        <div className="relative z-20 p-2 sm:p-3 flex flex-wrap items-center justify-between gap-2">
          {selectedSlotId && pitchAssignments[selectedSlotId] ? (
            <div
              data-testid="squad-tap-swap-banner"
              role="status"
              className="flex items-center gap-2 px-2.5 py-1 rounded-control bg-amber-500/20 border border-amber-300/70 text-amber-100 text-sm font-bold backdrop-blur-xl shadow-lg"
            >
              <span className="truncate max-w-[200px] sm:max-w-none">
                Swap <strong>{pitchAssignments[selectedSlotId].name.split(" ")[0]}</strong> — tap target slot
              </span>
              <button
                type="button"
                onClick={() => onSelectSlot(null)}
                className="min-h-[44px] sm:min-h-[28px] min-w-[44px] sm:min-w-0 px-2 rounded-control bg-slate-950/80 border border-amber-300/50 text-sm text-amber-200 font-black hover:bg-slate-900 touch-manipulation cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <div />
          )}
          {/* Right HUD: Squad Counter, Clear, Add Player */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div
              className={cn(
                "px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-control border font-mono tabular-metric font-bold text-xs backdrop-blur-xl shadow-lg flex items-center gap-1.5",
                assignedCount === formatCfg.playerCount
                  ? "bg-emerald-950/85 border-emerald-400/60 text-emerald-300"
                  : "bg-slate-950/85 border-white/20 text-muted"
              )}
            >
              <span className={assignedCount === formatCfg.playerCount ? "text-emerald-400 font-black" : "text-white font-black"}>
                {assignedCount}/{formatCfg.playerCount}
              </span>
              <span className="hidden sm:inline">
                {formatCfg.id === "11v11" ? "Fielded XI" : `${formatCfg.label} Fielded`}
              </span>
            </div>

            <Button
              variant="ghost"
              size="sm"
              data-testid="squad-clear-btn"
              aria-label="Clear"
              onClick={onClearPitch}
              disabled={assignedCount === 0}
              className="text-sm text-muted hover:text-rose-500 bg-transparent border-transparent min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-8 px-2.5"
              title="Clear all assigned players from pitch"
            >
              <Trash2 className="w-3.5 h-3.5 md:mr-1" />
              <span className="hidden md:inline">Clear</span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              aria-label="Add Player"
              onClick={onOpenAddPlayerModal}
              className="gap-1.5 text-sm font-bold min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-8 px-2.5 sm:px-3"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Add Player</span>
            </Button>
          </div>
        </div>

        {/* ATTACKING DIRECTION BANNER (Thin strip above pitch, outside so it never covers tokens) */}
        <div className="relative z-10 px-4 py-1 flex items-center justify-center">
          <div className="w-full max-w-md h-6 px-3 rounded-badge bg-slate-950/80 border border-emerald-500/30 flex items-center justify-between text-xs font-mono font-bold tracking-wide text-emerald-400 uppercase select-none">
            <span className="flex items-center gap-1 opacity-70">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>Own Half</span>
            </span>
            <span className="flex items-center gap-1 text-emerald-300 font-extrabold">
              <span>Attacking Direction</span>
              <ArrowRight className="w-3.5 h-3.5 text-amber-400" />
            </span>
            <span className="flex items-center gap-1 opacity-70">
              <span>Opponent</span>
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
            </span>
          </div>
        </div>

        {/* INNER GREEN PITCH CANVAS WITH FREE-FORM DRAG & DROP - One 105:68 box sized by real free space */}
        <div
          ref={pitchBoxContainerRef}
          className="relative z-10 w-full flex-1 min-h-[460px] sm:min-h-0 flex items-center justify-center p-0"
        >
          <div
            ref={pitchRef}
            data-drop-pitch="true"
            data-match-format={formatCfg.id}
            className={cn(
              "relative rounded-inner shadow-[0_20px_50px_rgba(0,0,0,0.85)] overflow-hidden border border-white/30",
              activeDrag ? "touch-none" : "touch-manipulation"
            )}
            style={
              pitchBoxSize
                ? {
                  width: `${pitchBoxSize.width}px`,
                  height: `${pitchBoxSize.height}px`,
                  backgroundColor: "var(--pitch-a)",
                  containerType: "inline-size",
                }
                : {
                  width: "100%",
                  maxHeight: "100%",
                  aspectRatio: isPortrait ? `${pitchW} / ${pitchL}` : `${pitchL} / ${pitchW}`,
                  backgroundColor: "var(--pitch-a)",
                  containerType: "inline-size",
                }
            }
          >
            {/* Format-Accurate SVG Pitch Markings */}
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none"
              viewBox={isPortrait ? `0 0 ${pitchW} ${pitchL}` : `0 0 ${pitchL} ${pitchW}`}
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <g transform={isPortrait ? `translate(0, ${pitchL}) rotate(-90)` : undefined}>
                {/* Vertical Turf Stripes */}
                {Array.from({ length: formatCfg.id === "5v5" || formatCfg.id === "7v7" ? 8 : 10 }).map((_, i, arr) => {
                  const stripeW = pitchL / arr.length;
                  return (
                    <rect
                      key={i}
                      x={i * stripeW}
                      y="0"
                      width={stripeW}
                      height={pitchW}
                      fill={i % 2 === 0 ? "var(--pitch-a)" : "var(--pitch-b)"}
                    />
                  );
                })}

                <g
                  data-testid="pitch-blueprint-lines"
                  className={blueprintActive ? "fx-blueprint-active" : undefined}
                >
                  <rect
                    x="0"
                    y="0"
                    width={pitchL}
                    height={pitchW}
                    stroke="var(--pitch-line)"
                    strokeWidth="0.45"
                    pathLength={blueprintActive ? 1 : undefined}
                  />

                  {/* Halfway Line */}
                  <line
                    x1={pitchL / 2}
                    y1="0"
                    x2={pitchL / 2}
                    y2={pitchW}
                    stroke="var(--pitch-line)"
                    strokeWidth="0.32"
                    pathLength={blueprintActive ? 1 : undefined}
                  />

                  {/* Center Circle & Spot */}
                  <circle
                    cx={pitchL / 2}
                    cy={pitchW / 2}
                    r={formatCfg.id === "5v5" ? 3 : formatCfg.id === "7v7" ? 5.5 : formatCfg.id === "9v9" ? 7.5 : 9.15}
                    stroke="var(--pitch-line)"
                    strokeWidth="0.32"
                    pathLength={blueprintActive ? 1 : undefined}
                  />
                  <circle cx={pitchL / 2} cy={pitchW / 2} r={formatCfg.id === "5v5" ? 0.35 : 0.5} fill="var(--pitch-line)" />

                  {formatCfg.id === "5v5" ? (
                    <>
                      {/* 5v5 Futsal D-shaped penalty arcs (6m) */}
                      <path
                        d={`M 0 ${pitchW / 2 - 6} A 6 6 0 0 1 0 ${pitchW / 2 + 6}`}
                        stroke="var(--pitch-line)"
                        strokeWidth="0.3"
                        fill="none"
                      />
                      <path
                        d={`M ${pitchL} ${pitchW / 2 - 6} A 6 6 0 0 0 ${pitchL} ${pitchW / 2 + 6}`}
                        stroke="var(--pitch-line)"
                        strokeWidth="0.3"
                        fill="none"
                      />
                      <circle cx="6" cy={pitchW / 2} r="0.3" fill="var(--pitch-line)" />
                      <circle cx={pitchL - 6} cy={pitchW / 2} r="0.3" fill="var(--pitch-line)" />
                      <circle cx="10" cy={pitchW / 2} r="0.25" fill="var(--pitch-line)" />
                      <circle cx={pitchL - 10} cy={pitchW / 2} r="0.25" fill="var(--pitch-line)" />
                    </>
                  ) : formatCfg.id === "7v7" ? (
                    <>
                      {/* 7v7 Penalty Areas + Dashed Retreat Lines */}
                      <rect x="0" y={pitchW / 2 - 11} width="10" height="22" stroke="var(--pitch-line)" strokeWidth="0.3" />
                      <rect x={pitchL - 10} y={pitchW / 2 - 11} width="10" height="22" stroke="var(--pitch-line)" strokeWidth="0.3" />
                      <line x1={pitchL * 0.25} y1="0" x2={pitchL * 0.25} y2={pitchW} stroke="var(--pitch-line)" strokeWidth="0.25" strokeDasharray="1.2 1.2" strokeOpacity="0.65" />
                      <line x1={pitchL * 0.75} y1="0" x2={pitchL * 0.75} y2={pitchW} stroke="var(--pitch-line)" strokeWidth="0.25" strokeDasharray="1.2 1.2" strokeOpacity="0.65" />
                      <circle cx="7.5" cy={pitchW / 2} r="0.35" fill="var(--pitch-line)" />
                      <circle cx={pitchL - 7.5} cy={pitchW / 2} r="0.35" fill="var(--pitch-line)" />
                    </>
                  ) : formatCfg.id === "9v9" ? (
                    <>
                      {/* 9v9 Penalty Areas + Dashed Final-Third Offside Lines */}
                      <rect x="0" y={pitchW / 2 - 16} width="13" height="32" stroke="var(--pitch-line)" strokeWidth="0.32" />
                      <rect x={pitchL - 13} y={pitchW / 2 - 16} width="13" height="32" stroke="var(--pitch-line)" strokeWidth="0.32" />
                      <rect x="0" y={pitchW / 2 - 7} width="4.5" height="14" stroke="var(--pitch-line)" strokeWidth="0.28" />
                      <rect x={pitchL - 4.5} y={pitchW / 2 - 7} width="4.5" height="14" stroke="var(--pitch-line)" strokeWidth="0.28" />
                      <line x1={pitchL / 3} y1="0" x2={pitchL / 3} y2={pitchW} stroke="var(--pitch-line)" strokeWidth="0.25" strokeDasharray="1.4 1.4" strokeOpacity="0.65" />
                      <line x1={(pitchL * 2) / 3} y1="0" x2={(pitchL * 2) / 3} y2={pitchW} stroke="var(--pitch-line)" strokeWidth="0.25" strokeDasharray="1.4 1.4" strokeOpacity="0.65" />
                      <circle cx="9.5" cy={pitchW / 2} r="0.38" fill="var(--pitch-line)" />
                      <circle cx={pitchL - 9.5} cy={pitchW / 2} r="0.38" fill="var(--pitch-line)" />
                    </>
                  ) : (
                    <>
                      {/* 11v11 LEFT (GK / Defence) Goal & Penalty Area */}
                      <rect x="0" y="13.8" width="16.5" height="40.4" stroke="var(--pitch-line)" strokeWidth="0.35" pathLength={blueprintActive ? 1 : undefined} />
                      <rect x="0" y="24.8" width="5.5" height="18.4" stroke="var(--pitch-line)" strokeWidth="0.3" pathLength={blueprintActive ? 1 : undefined} />
                      <circle cx="11" cy="34" r="0.4" fill="var(--pitch-line)" />
                      <path d="M 16.5 27.5 A 9.15 9.15 0 0 1 16.5 40.5" stroke="var(--pitch-line)" strokeWidth="0.3" fill="none" pathLength={blueprintActive ? 1 : undefined} />

                      {/* 11v11 RIGHT (Opponent / Attack) Goal & Penalty Area */}
                      <rect x="88.5" y="13.8" width="16.5" height="40.4" stroke="var(--pitch-line)" strokeWidth="0.35" pathLength={blueprintActive ? 1 : undefined} />
                      <rect x="99.5" y="24.8" width="5.5" height="18.4" stroke="var(--pitch-line)" strokeWidth="0.3" pathLength={blueprintActive ? 1 : undefined} />
                      <circle cx="94" cy="34" r="0.4" fill="var(--pitch-line)" />
                      <path d="M 88.5 27.5 A 9.15 9.15 0 0 0 88.5 40.5" stroke="var(--pitch-line)" strokeWidth="0.3" fill="none" pathLength={blueprintActive ? 1 : undefined} />
                    </>
                  )}

                  {/* Corner Arcs */}
                  <path d={`M 0 2 A 2 2 0 0 0 2 0`} stroke="var(--pitch-line)" strokeWidth="0.3" fill="none" />
                  <path d={`M ${pitchL - 2} 0 A 2 2 0 0 0 ${pitchL} 2`} stroke="var(--pitch-line)" strokeWidth="0.3" fill="none" />
                  <path d={`M 0 ${pitchW - 2} A 2 2 0 0 1 2 ${pitchW}`} stroke="var(--pitch-line)" strokeWidth="0.3" fill="none" />
                  <path d={`M ${pitchL - 2} ${pitchW} A 2 2 0 0 1 ${pitchL} ${pitchW - 2}`} stroke="var(--pitch-line)" strokeWidth="0.3" fill="none" />
                </g>
              </g>
            </svg>

            {/* 11 FORMATION SLOTS (Free-form repositionable) */}
            {(() => {
              const firstAssignedSlotId = placedSlots.find((s) => Boolean(pitchAssignments[s.id]))?.id;
              return placedSlots.map((slot) => {
                const assigned = pitchAssignments[slot.id];
                const isSelected = selectedSlotId === slot.id;

                return (
                  <PitchSlot
                    key={slot.id}
                    slot={slot}
                    assignedPlayer={assigned}
                    draggedPlayer={draggedPlayer}
                    isSelected={isSelected}
                    canSwapTarget={Boolean(selectedSlotId && selectedSlotId !== slot.id && pitchAssignments[selectedSlotId])}
                    isDropTarget={hoveredDropSlotId === slot.id && !(activeDrag?.kind === "pitch_slot" && activeDrag.sourceSlotId === slot.id)}
                    isDraggingSource={activeDrag?.kind === "pitch_slot" && activeDrag.sourceSlotId === slot.id}
                    isPortrait={isPortrait}
                    tokenScale={formatCfg.tokenScale}
                    showFlipHint={flipHintVisible && slot.id === firstAssignedSlotId}
                    onDismissFlipHint={dismissFlipHint}
                    onClick={() => handleSlotClick(slot)}
                    onPointerStart={(e, sId) => {
                      if (assigned) {
                        startPointerDrag(e, { kind: "pitch_slot", sourceSlotId: sId, player: assigned });
                      }
                    }}
                  />
                );
              });
            })()}
          </div>
        </div>

        {/* ========================================================= */}
        {/* DOCKED VISIBLE BENCH STRIP (Active Drop Target to Bench) */}
        {/* ========================================================= */}
        <div
          data-drop-bench="true"
          className={cn(
            "z-30 w-full shrink-0 px-3 py-1.5 bg-slate-950/92 backdrop-blur-2xl border-t transition-all flex flex-col justify-center shadow-2xl",
            benchOpen
              ? "fixed md:static inset-x-0 bottom-[52px] md:bottom-auto rounded-t-2xl md:rounded-none max-h-[65dvh] md:max-h-none z-40 md:z-30"
              : "relative",
            isBenchDragOver
              ? "border-amber-400 bg-amber-950/40 ring-2 ring-amber-400/50 shadow-[0_-5px_30px_rgba(251,191,36,0.3)]"
              : "border-white/20"
          )}
        >
          {/* Glowing Drop-to-Bench Highlight Overlay */}
          {isBenchDragOver && (
            <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/85 border-2 border-dashed border-amber-400 rounded-xl backdrop-blur-md shadow-[0_0_30px_rgba(251,191,36,0.35)] pointer-events-none">
              <div className="flex items-center gap-2 px-4 py-1.5 rounded-xl bg-amber-400/20 text-amber-300 font-mono font-bold text-xs border border-amber-400/50">
                <ArrowDownToLine className="w-4 h-4 text-amber-400" />
                <span>Drop here to move to Bench</span>
              </div>
            </div>
          )}

          {(() => {
            const benchGroups = [
              {
                key: "gk",
                short: "GK",
                title: "Goalkeepers (GK)",
                icon: Shield,
                border: "border-amber-500/25",
                accentText: "text-amber-300",
                badge: "bg-amber-500/15 text-amber-300 border-amber-500/30",
                empty: "No goalkeepers on bench.",
                players: unassignedPlayers.filter((p) => p.position.toUpperCase().includes("GK")),
              },
              {
                key: "def",
                short: "DEF",
                title: "Defenders (CB / FB)",
                icon: Shield,
                border: "border-sky-500/25",
                accentText: "text-sky-300",
                badge: "bg-sky-500/15 text-sky-300 border-sky-500/30",
                empty: "No defenders on bench.",
                players: unassignedPlayers.filter((p) =>
                  ["CB", "LCB", "RCB", "LB", "RB", "LWB", "RWB", "WB"].some((k) => p.position.toUpperCase().includes(k))
                ),
              },
              {
                key: "mid",
                short: "MID",
                title: "Midfielders (MF)",
                icon: Layers,
                border: "border-emerald-500/25",
                accentText: "text-emerald-300",
                badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
                empty: "No midfielders on bench.",
                players: unassignedPlayers.filter((p) =>
                  ["DM", "LDM", "RDM", "CDM", "CM", "LCM", "RCM", "AM", "CAM", "LAM", "RAM", "LM", "RM", "MF"].some((k) =>
                    p.position.toUpperCase().includes(k)
                  )
                ),
              },
              {
                key: "fwd",
                short: "ATT",
                title: "Attackers (ATT)",
                icon: Zap,
                border: "border-rose-500/25",
                accentText: "text-rose-300",
                badge: "bg-rose-500/15 text-rose-300 border-rose-500/30",
                empty: "No attackers on bench.",
                players: unassignedPlayers.filter((p) => {
                  const pos = p.position.toUpperCase();
                  return (
                    !pos.includes("GK") &&
                    !["CB", "LCB", "RCB", "LB", "RB", "LWB", "RWB", "WB"].some((k) => pos.includes(k)) &&
                    !["DM", "LDM", "RDM", "CDM", "CM", "LCM", "RCM", "AM", "CAM", "LAM", "RAM", "LM", "RM", "MF"].some((k) =>
                      pos.includes(k)
                    )
                  );
                }),
              },
            ];

            const handleOneClickAssign = (player: PlayerRosterItem) => {
              if (activeArmbandAssignRole) {
                onAssignArmband?.(player.id, activeArmbandAssignRole);
                return;
              }
              const openSlots = placedSlots.filter((s) => !pitchAssignments[s.id]);
              if (openSlots.length > 0) {
                const posUpper = player.position.toUpperCase();
                const exact = openSlots.find((s) => s.label.toUpperCase() === posUpper);
                const targetSlot = exact || openSlots[0];
                onAssignPlayerToSlot(targetSlot.id, player);
              } else {
                setCardPlayer({ player, slotLabel: "Bench" });
              }
            };

            return (
              <>
                {/* Thin Collapsed Bar showing the 4 group counts */}
                <div className="flex items-center justify-between gap-2 px-1">
                  <button
                    type="button"
                    onClick={() => setBenchOpen((prev) => !prev)}
                    className="min-h-[44px] sm:min-h-0 flex items-center gap-2 text-left hover:text-amber-300 transition-colors cursor-pointer"
                    aria-expanded={benchOpen}
                    title={benchOpen ? "Collapse bench drawer" : "Expand bench drawer"}
                  >
                    {benchOpen ? (
                      <ChevronDown className="w-4 h-4 text-amber-400 shrink-0" />
                    ) : (
                      <ChevronUp className="w-4 h-4 text-amber-400 shrink-0" />
                    )}
                    <Users className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="text-sm font-mono font-black text-foreground uppercase tracking-wider">
                      Bench ({unassignedPlayers.length})
                    </span>
                    <div className="hidden sm:flex items-center gap-1.5 ml-1">
                      {benchGroups.map((g) => (
                        <span
                          key={g.key}
                          className={cn(
                            "px-1.5 py-0.5 rounded-badge text-xs font-mono font-bold border",
                            g.badge
                          )}
                        >
                          {g.short} {g.players.length}
                        </span>
                      ))}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={onOpenAddPlayerModal}
                    className="min-h-[44px] sm:min-h-0 flex items-center gap-1.5 px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-control border border-dashed border-white/25 hover:border-amber-400 bg-white/5 hover:bg-white/10 text-sm font-bold text-muted hover:text-white transition-all shrink-0 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-amber-400" />
                    <span>+ Add Player</span>
                  </button>
                </div>

                {/* Always-visible Scrollable 4-Section Bench Roster below the pitch */}
                {benchOpen && (
                  <div className="mt-2 pt-2 border-t border-white/10">
                    {unassignedPlayers.length === 0 ? (
                      <div
                        data-testid="bench-empty-state"
                        className="p-4 rounded-xl border border-dashed border-white/15 bg-slate-900/60 text-center space-y-2"
                      >
                        <p className="text-sm font-semibold text-foreground">
                          All squad players are on the pitch. Add a player or move someone to the bench.
                        </p>
                      </div>
                    ) : (
                      <>
                        <div
                          data-testid="squad-bench-scroll"
                          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5 max-h-[220px] overflow-y-auto pr-0.5 custom-scrollbar"
                        >
                          {benchGroups.map((group) => {
                            const GroupIcon = group.icon;
                            return (
                              <div
                                key={group.key}
                                className={cn(
                                  "rounded-[16px] border bg-slate-900/75 backdrop-blur-xl p-2.5 flex flex-col gap-2",
                                  group.border
                                )}
                              >
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-1.5">
                                    <GroupIcon className={cn("w-3.5 h-3.5", group.accentText)} />
                                    <span className="text-sm font-bold text-foreground">{group.title}</span>
                                  </div>
                                  <span className={cn("px-2 py-0.5 rounded-badge text-xs font-mono font-bold border", group.badge)}>
                                    {group.players.length}
                                  </span>
                                </div>

                                {group.players.length > 0 ? (
                                  <div className="grid grid-cols-1 gap-1.5">
                                    {group.players.map((player) => (
                                      <div
                                        key={player.id}
                                        role="button"
                                        tabIndex={0}
                                        onPointerDown={(e) => startPointerDrag(e, { kind: "roster_player", player })}
                                        onClick={() => {
                                          if (suppressNextClickRef.current) return;
                                          if (activeArmbandAssignRole) {
                                            onAssignArmband?.(player.id, activeArmbandAssignRole);
                                            return;
                                          }
                                          if (selectedSlotId) {
                                            onAssignPlayerToSlot(selectedSlotId, player);
                                            onSelectSlot(null);
                                            setSelectedBenchPlayer(null);
                                            return;
                                          }
                                          setSelectedBenchPlayer((prev) => (prev?.id === player.id ? null : player));
                                        }}
                                        onKeyDown={(e) => {
                                          if (e.key === "Enter" || e.key === " ") {
                                            e.preventDefault();
                                            handleOneClickAssign(player);
                                          }
                                        }}
                                        className={cn(
                                          "group min-h-[44px] touch-manipulation flex items-center gap-2.5 p-2 rounded-xl border transition-all cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400",
                                          selectedBenchPlayer?.id === player.id
                                            ? "border-emerald-400 bg-emerald-500/20 ring-2 ring-emerald-400"
                                            : "border-white/10 bg-slate-950/75 hover:bg-slate-800/90 hover:border-amber-400/70"
                                        )}
                                        title={`Tap to select ${player.name}, or drag onto slot`}
                                      >
                                        <FlipCard player={player}>
                                          <div className="relative shrink-0">
                                            <div
                                              className={cn(
                                                "w-10 h-10 rounded-full relative flex items-center justify-center font-mono font-black text-xs overflow-hidden border-2",
                                                player.leadershipRole === "captain"
                                                  ? "border-amber-300 ring-2 ring-amber-400/90 shadow-[0_0_14px_rgba(251,191,36,0.65)]"
                                                  : player.leadershipRole === "vice_captain"
                                                    ? "border-white ring-2 ring-slate-200/90 shadow-[0_0_12px_rgba(226,232,240,0.6)]"
                                                    : "border-white/25",
                                                getAvatarColorClass(player.name || player.id)
                                              )}
                                            >
                                              {!isGeneratedAvatarUrl(player.avatarUrl) ? (
                                                <img
                                                  src={player.avatarUrl}
                                                  alt={player.name}
                                                  width={40}
                                                  height={40}
                                                  loading="lazy"
                                                  decoding="async"
                                                  className="w-full h-full object-cover object-top"
                                                />
                                              ) : (
                                                <InitialsAvatar name={player.name} size={40} className="w-full h-full" />
                                              )}
                                            </div>
                                            {player.leadershipRole === "captain" && (
                                              <span className="absolute -top-1.5 -right-1.5 w-[22px] h-[22px] rounded-full flex items-center justify-center text-xs font-mono font-black bg-gradient-to-br from-amber-300 via-amber-400 to-yellow-500 text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.9)] border border-amber-200 ring-2 ring-slate-950 z-10">
                                                C
                                              </span>
                                            )}
                                            {player.leadershipRole === "vice_captain" && (
                                              <span className="absolute -top-1.5 -right-1.5 w-[22px] h-[22px] rounded-full flex items-center justify-center text-xs font-mono font-black bg-gradient-to-br from-white via-slate-100 to-slate-300 text-slate-950 shadow-[0_0_12px_rgba(255,255,255,0.85)] border border-white ring-2 ring-slate-950 z-10">
                                                VC
                                              </span>
                                            )}
                                          </div>

                                          <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between gap-1">
                                              <span className="text-sm font-bold text-white truncate group-hover:text-amber-200">
                                                {player.name}
                                              </span>
                                              <span className="text-xs font-mono font-black text-amber-300 shrink-0">
                                                #{player.number}
                                              </span>
                                            </div>
                                            <div className="flex items-center gap-1.5 mt-0.5">
                                              <span
                                                data-testid={`bench-ovr-${player.id}`}
                                                className="px-1.5 py-0.2 rounded-badge text-xs font-mono font-black bg-emerald-500/20 text-emerald-300 border border-emerald-400/40"
                                              >
                                                {overallRating(toEnginePlayer(player).value, player.position).value}
                                              </span>
                                              {(() => {
                                                const fit = computeManagerFit(player as unknown as Record<string, unknown>, selectedManager);
                                                return (
                                                  <span
                                                    data-testid={`bench-fit-${player.id}`}
                                                    title={MANAGER_FIT_LABEL}
                                                    aria-label={`${MANAGER_FIT_LABEL}: ${formatManagerFit(fit)}`}
                                                    className={cn(
                                                      "px-1 py-0.2 rounded-badge text-xs font-mono font-bold border",
                                                      fit > 0
                                                        ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/35"
                                                        : fit < 0
                                                          ? "bg-amber-500/15 text-amber-200/80 border-amber-400/30"
                                                          : "bg-white/10 text-muted border-white/15"
                                                    )}
                                                  >
                                                    {formatManagerFit(fit)}
                                                  </span>
                                                );
                                              })()}
                                              <span className="px-1.5 py-0.2 rounded-badge text-xs font-mono font-black bg-emerald-400 text-slate-950 uppercase">
                                                {player.position}
                                              </span>
                                              {player.leadershipRole === "captain" && (
                                                <span className="px-1.5 py-0.2 rounded-badge text-xs font-mono font-black bg-amber-400 text-slate-950">
                                                  C
                                                </span>
                                              )}
                                              {player.leadershipRole === "vice_captain" && (
                                                <span className="px-1.5 py-0.2 rounded-badge text-xs font-mono font-black bg-white text-slate-950">
                                                  VC
                                                </span>
                                              )}
                                            </div>
                                          </div>
                                        </FlipCard>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <p className="text-sm text-muted py-1">{group.empty}</p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </>
            );
          })()}
        </div>
      </div>

      {/* 3D Flip Card Modal with Golden Hover Glow & Inline Edit */}
      {activeCardPlayer && (
        <Player3DCard
          player={activeCardPlayer.player}
          slotLabel={activeCardPlayer.slotLabel}
          isOpen={Boolean(cardPlayer)}
          onClose={() => setCardPlayer(null)}
          onUpdatePlayer={(updated) => {
            if (onUpdatePlayer) {
              onUpdatePlayer(updated);
            }
            setCardPlayer({ player: updated, slotLabel: activeCardPlayer.slotLabel });
          }}
          onRemoveFromPitch={() => {
            const slotEntry = Object.entries(pitchAssignments).find(
              ([_, p]) => p.id === activeCardPlayer.player.id
            );
            if (slotEntry) {
              onRemovePlayerFromSlot(slotEntry[0]);
            }
          }}
          onDeletePlayer={(id) => {
            if (onDeletePlayer) {
              onDeletePlayer(id);
            }
            setCardPlayer(null);
          }}
        />
      )}

      {/* Direct Click-to-Add Modal for Empty Slots */}
      {activeAssigningSlot && (
        <AssignSlotModal
          isOpen={Boolean(assigningSlot)}
          slot={activeAssigningSlot}
          unassignedPlayers={unassignedPlayers}
          onAssignExisting={(player) => {
            if (assigningSlot) {
              onAssignPlayerToSlot(assigningSlot.id, player);
            }
          }}
          onCreateAndAssign={async (data) => {
            if (assigningSlot) {
              await onCreateAndAssignPlayer(assigningSlot.id, data);
            }
          }}
          onClose={() => setAssigningSlot(null)}
        />
      )}

      {/* Pointer Drag Floating Ghost */}
      {activeDrag && dragCursor && (
        <div
          className="fixed z-[100] pointer-events-none -translate-x-1/2 -translate-y-1/2 px-3 py-1.5 rounded-control bg-slate-950/95 border-2 border-emerald-400 text-white text-xs font-bold shadow-2xl flex items-center gap-2"
          style={{ left: dragCursor.x, top: dragCursor.y }}
        >
          <span className="font-mono text-emerald-300">#{activeDrag.player.number}</span>
          <span>{activeDrag.player.name.split(" ").pop()}</span>
        </div>
      )}
    </div>
  );
}
