"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AvailabilityStatus, PlayerRosterItem } from "@/lib/api";
import type { FormationSlot } from "@/lib/formations";
import type { MatchFormat } from "@/lib/formats";
import { useDialogFocusTrap } from "@/components/ui/bottom-sheet";
import { InitialsAvatar, isGeneratedAvatarUrl } from "@/components/avatars/initials-avatar";
import { prefersReducedMotion } from "@/components/fx/reduced-motion";
import {
  buildKnowYourTeamLineup,
  computeDiamondCardPose,
  type KnowYourTeamEntry,
} from "@/lib/know-your-team";
import { cn } from "@/lib/utils";
import { RotateCw, X } from "lucide-react";

export interface KnowYourTeamModalProps {
  isOpen: boolean;
  onClose: () => void;
  placedSlots: FormationSlot[];
  pitchAssignments: Record<string, PlayerRosterItem>;
  matchFormat: MatchFormat;
  formationName: string;
  teamName?: string;
  availabilityMap?: Record<string, AvailabilityStatus>;
}

const DRAG_PX_PER_STEP = 140;
const DRAG_DEADZONE_PX = 8;
const WHEEL_STEP_THRESHOLD = 75;
const WHEEL_COOLDOWN_MS = 220;
const CAROUSEL_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

function getSignedCyclicDelta(index: number, centerPos: number, total: number): number {
  if (total <= 1) return 0;
  let d = (((index - centerPos) % total) + total) % total;
  if (d > total / 2) d -= total;
  return d;
}

function getShortestStepDelta(fromIndex: number, toIndex: number, total: number): number {
  if (total <= 1) return 0;
  let d = (toIndex - fromIndex) % total;
  if (d > total / 2) d -= total;
  if (d < -total / 2) d += total;
  return d;
}

function getReadinessBadgeClasses(readiness: "Playing" | "Sub" | "Out"): string {
  if (readiness === "Playing") {
    return "bg-emerald-700 text-white border border-emerald-500/70";
  }
  if (readiness === "Sub") {
    return "bg-amber-800 text-white border border-amber-500/70";
  }
  return "bg-rose-800 text-white border border-rose-500/70";
}

function getStatBarColor(value: number): string {
  if (value >= 82) return "bg-emerald-400";
  if (value >= 70) return "bg-cyan-400";
  return "bg-amber-400";
}

export function KnowYourTeamModal({
  isOpen,
  onClose,
  placedSlots,
  pitchAssignments,
  matchFormat,
  formationName,
  teamName = "Squad",
  availabilityMap,
}: KnowYourTeamModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  useDialogFocusTrap(isOpen, dialogRef, onClose);

  const lineup = useMemo<KnowYourTeamEntry[]>(
    () =>
      buildKnowYourTeamLineup({
        placedSlots,
        pitchAssignments,
        matchFormat,
        availabilityMap,
      }),
    [placedSlots, pitchAssignments, matchFormat, availabilityMap]
  );

  const total = lineup.length;
  const [virtualIndex, setVirtualIndex] = useState(0);
  const [dragOffsetSteps, setDragOffsetSteps] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [flippedCardIndex, setFlippedCardIndex] = useState<number | null>(null);
  const [stageWidth, setStageWidth] = useState(1200);
  const [reducedMotion, setReducedMotion] = useState(false);

  const prevDeltasRef = useRef<Record<string, number>>({});
  const pointerStateRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    lastX: number;
    lastTime: number;
    velocityPxPerMs: number;
    movedPastDeadzone: boolean;
  } | null>(null);

  const wheelAccumRef = useRef(0);
  const lastWheelStepTimeRef = useRef(0);
  const wheelResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeIndex = total > 0 ? ((virtualIndex % total) + total) % total : 0;

  // Reset to Index 0 (GK) whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    setVirtualIndex(0);
    setDragOffsetSteps(0);
    setIsDragging(false);
    setFlippedCardIndex(null);
    setReducedMotion(prefersReducedMotion());
    prevDeltasRef.current = {};
  }, [isOpen, total]);

  // Body scroll lock while open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // Track stage width for strict symmetrical diamond radii
  useEffect(() => {
    if (!isOpen) return;
    const updateWidth = () => {
      const w = stageRef.current?.clientWidth || window.innerWidth;
      setStageWidth(w);
    };
    updateWidth();
    window.addEventListener("resize", updateWidth);
    return () => window.removeEventListener("resize", updateWidth);
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (wheelResetTimerRef.current) clearTimeout(wheelResetTimerRef.current);
    };
  }, []);

  const stepBy = useCallback(
    (steps: number) => {
      if (total <= 1 || steps === 0) return;
      setFlippedCardIndex(null);
      setVirtualIndex((prev) => prev + steps);
    },
    [total]
  );

  const goToIndex = useCallback(
    (targetIdx: number) => {
      if (total <= 1) return;
      const clamped = ((targetIdx % total) + total) % total;
      const current = ((virtualIndex % total) + total) % total;
      const shortest = getShortestStepDelta(current, clamped, total);
      if (shortest === 0) return;
      setFlippedCardIndex(null);
      setVirtualIndex((prev) => prev + shortest);
    },
    [total, virtualIndex]
  );

  // Left / Right keyboard arrow navigation
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        stepBy(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepBy(-1);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, stepBy]);

  // Calibrated pointer/touch drag with 8px deadzone & 140px/step sensitivity
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (total <= 1) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const target = e.target as HTMLElement | null;
    if (target?.closest("button, a, input, select")) return;

    pointerStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      lastX: e.clientX,
      lastTime: performance.now(),
      velocityPxPerMs: 0,
      movedPastDeadzone: false,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ps = pointerStateRef.current;
    if (!ps || !ps.active || ps.pointerId !== e.pointerId) return;

    const dxTotal = e.clientX - ps.startX;
    if (!ps.movedPastDeadzone) {
      if (Math.abs(dxTotal) < DRAG_DEADZONE_PX) return;
      ps.movedPastDeadzone = true;
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }
    }

    const now = performance.now();
    const dt = Math.max(8, now - ps.lastTime);
    const instantVel = (e.clientX - ps.lastX) / dt;
    ps.velocityPxPerMs = ps.velocityPxPerMs * 0.55 + instantVel * 0.45;
    ps.lastX = e.clientX;
    ps.lastTime = now;

    // Dragging left (-dx) advances forward (+steps)
    const effectiveDx =
      dxTotal > 0 ? dxTotal - DRAG_DEADZONE_PX : dxTotal + DRAG_DEADZONE_PX;
    setDragOffsetSteps(-effectiveDx / DRAG_PX_PER_STEP);
  };

  const finishPointerDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const ps = pointerStateRef.current;
    if (!ps || !ps.active || ps.pointerId !== e.pointerId) return;
    pointerStateRef.current = null;

    if (!ps.movedPastDeadzone) {
      setDragOffsetSteps(0);
      setIsDragging(false);
      return;
    }

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    const dxTotal = e.clientX - ps.startX;
    const effectiveDx =
      dxTotal > 0 ? dxTotal - DRAG_DEADZONE_PX : dxTotal + DRAG_DEADZONE_PX;
    const baseSteps = -effectiveDx / DRAG_PX_PER_STEP;
    const velocityBonus = Math.max(
      -0.65,
      Math.min(0.65, (-ps.velocityPxPerMs * 110) / DRAG_PX_PER_STEP)
    );
    const snappedSteps = Math.round(baseSteps + velocityBonus);

    setIsDragging(false);
    setDragOffsetSteps(0);
    if (snappedSteps !== 0) {
      stepBy(snappedSteps);
    }
  };

  // Debounced wheel / trackpad scroll
  const handleStageWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (total <= 1) return;
    const dominantDelta =
      Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(dominantDelta) < 2) return;

    wheelAccumRef.current += dominantDelta;

    if (wheelResetTimerRef.current) clearTimeout(wheelResetTimerRef.current);
    wheelResetTimerRef.current = setTimeout(() => {
      wheelAccumRef.current = 0;
    }, 180);

    const now = performance.now();
    if (now - lastWheelStepTimeRef.current < WHEEL_COOLDOWN_MS) return;

    if (Math.abs(wheelAccumRef.current) >= WHEEL_STEP_THRESHOLD) {
      const dir = wheelAccumRef.current > 0 ? 1 : -1;
      wheelAccumRef.current = 0;
      lastWheelStepTimeRef.current = now;
      stepBy(dir);
    }
  };

  if (!isOpen || total === 0) return null;

  const continuousCenter = virtualIndex + dragOffsetSteps;
  const activeEntry = lineup[activeIndex];

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Know Your Team"
      data-testid="know-your-team-modal"
      tabIndex={-1}
      className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#060B14] text-white select-none focus:outline-none"
    >
      {/* Pure CSS Symmetrical Radial Studio Lights & Geometric Diamond Rings (zero noise/dither) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[780px] h-[520px] blur-3xl opacity-75"
          style={{
            background:
              "radial-gradient(ellipse at 50% 50%, rgba(16, 185, 129, 0.34) 0%, rgba(6, 182, 212, 0.18) 42%, rgba(6, 11, 20, 0) 74%)",
          }}
        />
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] blur-2xl opacity-60"
          style={{
            background:
              "radial-gradient(circle at 50% 45%, rgba(52, 211, 153, 0.24) 0%, rgba(6, 182, 212, 0.12) 48%, rgba(6, 11, 20, 0) 75%)",
          }}
        />
        {/* Symmetrical geometric diamond pitch-line rings */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[420px] h-[420px] sm:w-[540px] sm:h-[540px] rotate-45 border border-emerald-400/20 rounded-inner" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] sm:w-[740px] sm:h-[740px] rotate-45 border border-cyan-400/12 rounded-inner" />
      </div>

      {/* Top Modal Bar */}
      <header className="relative z-20 shrink-0 flex items-center justify-between gap-3 px-4 sm:px-8 pt-4 pb-2 border-b border-white/10 bg-[#070D18]">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <h2 className="text-lg sm:text-xl font-black tracking-tight text-white">
            Know Your Team
          </h2>
          <span className="px-2.5 py-0.5 rounded-badge bg-[#122033] border border-emerald-400/40 text-emerald-300 text-sm font-mono font-bold">
            {matchFormat}
          </span>
          <span className="px-2.5 py-0.5 rounded-badge bg-[#122033] border border-white/15 text-slate-200 text-sm font-semibold hidden sm:inline-block">
            {formationName}
          </span>
          <span className="text-sm font-mono font-bold text-slate-200 tabular-nums">
            {activeIndex + 1} / {total}
          </span>
          <span className="text-sm text-slate-300 hidden md:inline">
            {teamName}
          </span>
        </div>

        <button
          type="button"
          data-testid="kyt-close-btn"
          aria-label="Close Know Your Team"
          onClick={onClose}
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-4 rounded-control bg-[#131E33] hover:bg-[#1C2C49] text-white border border-white/25 text-sm font-semibold transition-colors touch-manipulation cursor-pointer shrink-0"
        >
          <X className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Close</span>
        </button>
      </header>

      {/* Symmetrical 3D Diamond Carousel Stage */}
      <div
        ref={stageRef}
        data-testid="kyt-carousel-stage"
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={finishPointerDrag}
        onPointerCancel={finishPointerDrag}
        onWheel={handleStageWheel}
        style={{
          perspective: "1400px",
          touchAction: "pan-y",
        }}
        className="relative z-10 flex-1 w-full flex items-center justify-center overflow-hidden cursor-grab active:cursor-grabbing"
      >
        <div
          className="relative flex items-center justify-center w-full h-full"
          style={{ transformStyle: "preserve-3d" }}
        >
          {lineup.map((entry, idx) => {
            const delta = getSignedCyclicDelta(idx, continuousCenter, total);
            const prevDelta = prevDeltasRef.current[entry.slot.id];
            const wrappedRearSeam =
              prevDelta !== undefined && Math.abs(delta - prevDelta) > total * 0.55;
            prevDeltasRef.current[entry.slot.id] = delta;

            const pose = computeDiamondCardPose(delta, total, stageWidth);
            const isActive = idx === activeIndex && Math.abs(dragOffsetSteps) < 0.25;
            const isCardFlipped = isActive && flippedCardIndex === idx;
            const transitionStyle =
              isDragging || reducedMotion || wrappedRearSeam
                ? "none"
                : `transform 480ms ${CAROUSEL_EASE}, opacity 420ms ease`;

            const cardTransform = `translate3d(${pose.translateX}px, ${pose.translateY}px, ${pose.translateZ}px) rotateY(${pose.rotateY}deg) scale(${pose.scale})`;

            return (
              <div
                key={`${entry.slot.id}-${entry.player.id}`}
                data-testid={isActive ? "kyt-active-card" : `kyt-flank-card-${idx}`}
                style={{
                  position: "absolute",
                  transform: cardTransform,
                  opacity: pose.opacity,
                  zIndex: pose.zIndex,
                  transition: transitionStyle,
                  transformStyle: "preserve-3d",
                }}
                className="w-[310px] sm:w-[370px] md:w-[410px] h-[440px] sm:h-[500px]"
              >
                {isActive ? (
                  /* ==================== ACTIVE HERO 3D FLIP CARD ==================== */
                  <div
                    className="relative w-full h-full"
                    style={{ perspective: "1200px" }}
                  >
                    <div
                      className={cn(
                        "relative w-full h-full [transform-style:preserve-3d]",
                        reducedMotion ? "" : "transition-transform duration-500 ease-out",
                        isCardFlipped && "[transform:rotateY(180deg)]"
                      )}
                    >
                      {/* ---------- CARD FRONT: MAIN PLAYER PROFILE ---------- */}
                      <section
                        aria-hidden={isCardFlipped}
                        aria-label={`${entry.player.name} Profile`}
                        className="absolute inset-0 rounded-[24px] bg-[#0B1220] border-2 border-emerald-400/65 shadow-[0_24px_70px_rgba(0,0,0,0.8)] p-5 sm:p-6 flex flex-col justify-between [backface-visibility:hidden]"
                      >
                        {/* Subtle radial highlight layer behind text */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 rounded-[22px]"
                          style={{
                            background:
                              "radial-gradient(circle at 50% 18%, rgba(16, 185, 129, 0.16) 0%, rgba(6, 182, 212, 0.06) 45%, rgba(11, 18, 32, 0) 75%)",
                          }}
                        />

                        {/* Top Row: Tactical Slot, Jersey Number, OVR */}
                        <div className="relative z-10 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="px-2.5 py-1 rounded-badge bg-emerald-700 text-white text-sm font-mono font-bold">
                              {entry.displaySlotLabel}
                            </span>
                            <span className="px-2.5 py-1 rounded-badge bg-[#142036] border border-white/20 text-slate-100 text-sm font-mono font-bold tabular-nums">
                              #{entry.player.number}
                            </span>
                          </div>
                          <span className="px-3 py-1 rounded-badge bg-[#122638] border border-cyan-400/50 text-cyan-200 text-sm font-mono font-bold tabular-nums">
                            OVR {entry.overall}
                          </span>
                        </div>

                        {/* Center: Large Portrait / Jersey Badge */}
                        <div className="relative z-10 flex flex-col items-center text-center my-auto py-2 gap-3.5">
                          <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-2xl border-2 border-emerald-400/70 bg-[#111C30] overflow-hidden shadow-[0_0_32px_rgba(16,185,129,0.28)] flex items-center justify-center">
                            {!isGeneratedAvatarUrl(entry.player.avatarUrl) ? (
                              <img
                                src={entry.player.avatarUrl}
                                alt={entry.player.name}
                                className="w-full h-full object-cover object-top"
                              />
                            ) : (
                              <InitialsAvatar
                                name={entry.player.name}
                                size={128}
                                className="w-full h-full"
                              />
                            )}
                          </div>

                          <div className="space-y-1.5 w-full px-1">
                            <h3 className="text-xl sm:text-2xl font-black text-white tracking-tight leading-snug break-words">
                              {entry.player.name}
                            </h3>
                            <p className="text-sm font-semibold text-emerald-300 leading-snug">
                              {entry.roleSummary}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center justify-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-badge bg-[#142036] border border-white/20 text-slate-100 text-sm font-semibold">
                              Pos: {entry.player.position}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-badge bg-[#142036] border border-white/20 text-slate-100 text-sm font-semibold">
                              {entry.player.preferredFoot || "Right"} Foot
                            </span>
                            {entry.player.leadershipRole === "captain" && (
                              <span className="px-2.5 py-0.5 rounded-badge bg-amber-700 border border-amber-400/70 text-white text-sm font-bold">
                                Captain (C)
                              </span>
                            )}
                            {entry.player.leadershipRole === "vice_captain" && (
                              <span className="px-2.5 py-0.5 rounded-badge bg-slate-700 border border-slate-300/60 text-white text-sm font-bold">
                                Vice-Captain (VC)
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Bottom Action: Flip for Attributes */}
                        <div className="relative z-10 pt-2">
                          <button
                            type="button"
                            data-testid="kyt-flip-card-btn"
                            tabIndex={isCardFlipped ? -1 : 0}
                            onClick={() => setFlippedCardIndex(idx)}
                            className="w-full min-h-[44px] px-4 rounded-control bg-emerald-700 hover:bg-emerald-600 text-white border border-emerald-400/70 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors touch-manipulation cursor-pointer"
                          >
                            <RotateCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Flip for Attributes</span>
                          </button>
                        </div>
                      </section>

                      {/* ---------- CARD BACK: PLAYER ATTRIBUTES ---------- */}
                      <section
                        aria-hidden={!isCardFlipped}
                        aria-label={`${entry.player.name} Attributes`}
                        className="absolute inset-0 rounded-[24px] bg-[#0B1220] border-2 border-cyan-400/65 shadow-[0_24px_70px_rgba(0,0,0,0.8)] p-5 sm:p-6 flex flex-col justify-between [backface-visibility:hidden] [transform:rotateY(180deg)]"
                      >
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 rounded-[22px]"
                          style={{
                            background:
                              "radial-gradient(circle at 50% 15%, rgba(6, 182, 212, 0.16) 0%, rgba(16, 185, 129, 0.06) 45%, rgba(11, 18, 32, 0) 75%)",
                          }}
                        />

                        {/* Back Header */}
                        <div className="relative z-10 flex items-center justify-between gap-2 pb-2.5 border-b border-white/15">
                          <div className="min-w-0">
                            <h3 className="text-base sm:text-lg font-black text-white leading-tight break-words">
                              #{entry.player.number} {entry.player.name}
                            </h3>
                            <p className="text-sm text-cyan-200 font-semibold">
                              {entry.displaySlotLabel} — {entry.roleSummary}
                            </p>
                          </div>
                          <span
                            className={cn(
                              "px-2.5 py-1 rounded-badge text-sm font-mono font-bold shrink-0",
                              getReadinessBadgeClasses(entry.readiness)
                            )}
                          >
                            {entry.readiness}
                          </span>
                        </div>

                        {/* Core 6 Attribute Bars */}
                        <div
                          data-testid="kyt-attr-bars"
                          className="relative z-10 grid grid-cols-2 gap-x-4 gap-y-2.5 my-auto py-2"
                        >
                          {entry.coreAttributes.map((stat) => (
                            <div key={stat.key} className="space-y-1">
                              <div className="flex items-center justify-between gap-2 text-sm">
                                <span className="text-slate-200 font-semibold">
                                  {stat.label}
                                </span>
                                <span className="text-white font-mono font-bold tabular-nums">
                                  {stat.value}
                                </span>
                              </div>
                              <div className="h-2 w-full rounded-badge bg-[#18253C] overflow-hidden">
                                <div
                                  className={cn("h-full rounded-badge", getStatBarColor(stat.value))}
                                  style={{ width: `${stat.value}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Secondary / Extra Playable Positions */}
                        <div className="relative z-10 p-3 rounded-inner bg-[#111C30] border border-white/15 space-y-1.5">
                          <div className="text-sm font-semibold text-slate-200">
                            Also Plays &amp; Readiness
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {entry.secondaryPositions.length > 0 ? (
                              entry.secondaryPositions.map((pos) => (
                                <span
                                  key={pos}
                                  className="px-2 py-0.5 rounded-badge bg-[#182842] border border-cyan-400/40 text-cyan-200 text-sm font-mono font-bold"
                                >
                                  {pos}
                                </span>
                              ))
                            ) : (
                              <span className="text-sm text-slate-300">
                                Specialist {entry.player.position}
                              </span>
                            )}
                            <span className="px-2 py-0.5 rounded-badge bg-[#182842] border border-white/20 text-slate-100 text-sm font-semibold">
                              OVR {entry.overall}
                            </span>
                          </div>
                        </div>

                        {/* Back to Profile Button */}
                        <div className="relative z-10 pt-2">
                          <button
                            type="button"
                            data-testid="kyt-flip-back-btn"
                            tabIndex={isCardFlipped ? 0 : -1}
                            onClick={() => setFlippedCardIndex(null)}
                            className="w-full min-h-[44px] px-4 rounded-control bg-[#131E33] hover:bg-[#1C2C49] text-white border border-white/25 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors touch-manipulation cursor-pointer"
                          >
                            <RotateCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Back to Profile</span>
                          </button>
                        </div>
                      </section>
                    </div>
                  </div>
                ) : (
                  /* ==================== FLANKING / REAR CARD (CLICK TO FOCUS) ==================== */
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={`Focus ${entry.player.name} (${entry.displaySlotLabel})`}
                    onClick={() => goToIndex(idx)}
                    className="w-full h-full min-h-[44px] text-sm text-left rounded-[24px] bg-[#0B1220] border border-white/20 hover:border-emerald-400/60 shadow-[0_18px_48px_rgba(0,0,0,0.65)] transition-colors touch-manipulation cursor-pointer overflow-visible"
                  >
                    <div
                      aria-hidden="true"
                      className="w-full h-full p-5 sm:p-6 rounded-[24px] overflow-hidden flex flex-col justify-between"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-1 rounded-badge bg-emerald-800 text-white text-sm font-mono font-bold">
                          {entry.displaySlotLabel}
                        </span>
                        <span className="px-2.5 py-1 rounded-badge bg-[#142036] border border-white/20 text-slate-100 text-sm font-mono font-bold tabular-nums">
                          #{entry.player.number}
                        </span>
                      </div>

                      <div className="flex flex-col items-center text-center my-auto gap-3">
                        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl border border-white/25 bg-[#111C30] overflow-hidden flex items-center justify-center">
                          {!isGeneratedAvatarUrl(entry.player.avatarUrl) ? (
                            <img
                              src={entry.player.avatarUrl}
                              alt=""
                              className="w-full h-full object-cover object-top"
                            />
                          ) : (
                            <InitialsAvatar
                              name={entry.player.name}
                              size={112}
                              className="w-full h-full"
                            />
                          )}
                        </div>
                        <div className="text-lg sm:text-xl font-black text-white leading-snug">
                          {entry.player.name}
                        </div>
                        <div className="text-sm font-semibold text-emerald-300">
                          OVR {entry.overall}
                        </div>
                      </div>

                      <div className="text-center text-sm font-semibold text-slate-300">
                        Select to Focus
                      </div>
                    </div>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Controls & Position-Sequence Scrubber Bar */}
      <footer className="relative z-20 shrink-0 px-3 sm:px-6 py-3 border-t border-white/10 bg-[#070D18] space-y-2.5">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <button
            type="button"
            data-testid="kyt-prev-btn"
            onClick={() => stepBy(-1)}
            disabled={total <= 1}
            className="min-h-[44px] min-w-[44px] px-4 rounded-control bg-[#131E33] hover:bg-[#1C2C49] text-white border border-white/25 text-sm font-semibold transition-colors touch-manipulation cursor-pointer disabled:opacity-40 shrink-0"
          >
            Prev
          </button>

          <div className="text-center text-sm font-semibold text-slate-200">
            <span>{activeEntry.displaySlotLabel}</span>
            <span className="mx-2 text-slate-400" aria-hidden="true">
              /
            </span>
            <span>{activeEntry.player.name}</span>
          </div>

          <button
            type="button"
            data-testid="kyt-next-btn"
            onClick={() => stepBy(1)}
            disabled={total <= 1}
            className="min-h-[44px] min-w-[44px] px-4 rounded-control bg-[#131E33] hover:bg-[#1C2C49] text-white border border-white/25 text-sm font-semibold transition-colors touch-manipulation cursor-pointer disabled:opacity-40 shrink-0"
          >
            Next
          </button>
        </div>

        {/* Tactical Position-Sequence Scrubber Bar */}
        <nav
          aria-label="Position sequence scrubber"
          data-testid="kyt-position-scrubber"
          className="max-w-5xl mx-auto flex items-center sm:justify-center gap-1.5 overflow-x-auto pb-1"
        >
          {lineup.map((entry, idx) => {
            const isCurrent = idx === activeIndex;
            return (
              <button
                key={`scrubber-${entry.slot.id}`}
                type="button"
                data-testid={`kyt-scrubber-btn-${idx}`}
                aria-current={isCurrent ? "true" : undefined}
                aria-label={`Jump to ${entry.displaySlotLabel}: ${entry.player.name}`}
                onClick={() => goToIndex(idx)}
                className={cn(
                  "min-h-[44px] min-w-[44px] px-3 rounded-control text-sm font-mono font-bold transition-colors touch-manipulation cursor-pointer shrink-0",
                  isCurrent
                    ? "bg-emerald-700 text-white border border-emerald-400"
                    : "bg-[#121D30] hover:bg-[#1B2B46] text-slate-200 border border-white/20"
                )}
              >
                {entry.displaySlotLabel}
              </button>
            );
          })}
        </nav>
      </footer>
    </div>
  );
}
