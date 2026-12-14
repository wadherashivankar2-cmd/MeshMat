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
  getPositionalCardTheme,
  type KnowYourTeamEntry,
} from "@/lib/know-your-team";
import { cn } from "@/lib/utils";
import { RotateCw } from "lucide-react";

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

const DRAG_PX_PER_STEP = 120;
const DRAG_DEADZONE_PX = 8;
const WHEEL_STEP_THRESHOLD = 75;
const WHEEL_COOLDOWN_MS = 220;
const DECK_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

function getShortestStepDelta(fromIndex: number, toIndex: number, total: number): number {
  if (total <= 1) return 0;
  let d = (toIndex - fromIndex) % total;
  if (d > total / 2) d -= total;
  if (d < -total / 2) d += total;
  return d;
}

function getReadinessBadgeClasses(readiness: "Playing" | "Sub" | "Out"): string {
  if (readiness === "Playing") {
    return "bg-emerald-800 text-white border border-emerald-400/70";
  }
  if (readiness === "Sub") {
    return "bg-amber-800 text-white border border-amber-400/70";
  }
  return "bg-rose-800 text-white border border-rose-400/70";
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
  const [reducedMotion, setReducedMotion] = useState(false);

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

  // Calibrated pointer/touch swipe with 8px deadzone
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

  const activeEntry = lineup[activeIndex];
  const activeTheme = getPositionalCardTheme(activeEntry.displaySlotLabel);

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
      {/* Pure CSS Symmetrical Radial Glow Lights & Diamond Geometry (zero dithering/noise) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[740px] h-[520px] blur-3xl opacity-85 transition-colors duration-500"
          style={{
            background: `radial-gradient(ellipse at 50% 48%, ${activeTheme.accentGlow} 0%, rgba(14, 165, 233, 0.16) 44%, rgba(6, 11, 20, 0) 74%)`,
          }}
        />
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[460px] h-[460px] blur-2xl opacity-70"
          style={{
            background:
              "radial-gradient(circle at 50% 45%, rgba(52, 211, 153, 0.2) 0%, rgba(6, 182, 212, 0.1) 50%, rgba(6, 11, 20, 0) 76%)",
          }}
        />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[360px] h-[360px] sm:w-[480px] sm:h-[480px] rotate-45 border border-emerald-400/20 rounded-inner" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] sm:w-[680px] sm:h-[680px] rotate-45 border border-cyan-400/12 rounded-inner" />
      </div>

      {/* Top Modal Bar */}
      <header className="relative z-20 shrink-0 flex items-center justify-between gap-3 px-4 sm:px-8 pt-3.5 pb-2.5 border-b border-white/10 bg-[#070D18]">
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
          className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-4 rounded-control bg-[#131E33] hover:bg-[#1C2C49] text-white border border-white/25 text-sm font-semibold transition-colors touch-manipulation cursor-pointer shrink-0"
        >
          Close
        </button>
      </header>

      {/* Symmetrical Cascading Diamond Deck Stage */}
      <div
        data-testid="kyt-carousel-stage"
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={finishPointerDrag}
        onPointerCancel={finishPointerDrag}
        onWheel={handleStageWheel}
        style={{
          touchAction: "pan-y",
        }}
        className="relative z-10 flex-1 w-full flex items-center justify-center overflow-hidden cursor-grab active:cursor-grabbing"
      >
        <div className="relative flex items-center justify-center w-full h-full">
          {lineup.map((entry, idx) => {
            const pose = computeDiamondCardPose(idx, activeIndex, total);
            const isHero = pose.offset === 0;
            const isFlipped = isHero && flippedCardIndex === idx;
            const theme = getPositionalCardTheme(entry.displaySlotLabel);

            const dragShiftX =
              isHero && isDragging
                ? Math.max(-44, Math.min(44, -dragOffsetSteps * 40))
                : 0;
            const cardTransform = `translate3d(${pose.translateX + dragShiftX}px, ${pose.translateY}px, 0px) rotateZ(${pose.rotateZ}deg) scale(${pose.scale})`;
            const transitionStyle =
              isDragging || reducedMotion
                ? "none"
                : `transform 460ms ${DECK_EASE}, opacity 380ms ease`;

            return (
              <div
                key={`${entry.slot.id}-${entry.player.id}`}
                data-testid={isHero ? "kyt-active-card" : `kyt-flank-card-${idx}`}
                aria-hidden={!pose.isVisible || undefined}
                style={{
                  position: "absolute",
                  transform: cardTransform,
                  opacity: pose.opacity,
                  zIndex: pose.zIndex,
                  transition: transitionStyle,
                }}
                className={cn(
                  "w-[272px] sm:w-[304px] h-[372px] sm:h-[404px]",
                  !pose.isVisible && "pointer-events-none"
                )}
              >
                {isHero ? (
                  /* ==================== ACTIVE HERO 3D FLIP CARD ==================== */
                  <div
                    className="relative w-full h-full"
                    style={{ perspective: "1200px" }}
                  >
                    <div
                      className={cn(
                        "relative w-full h-full [transform-style:preserve-3d]",
                        reducedMotion ? "" : "transition-transform duration-500 ease-out",
                        isFlipped && "[transform:rotateY(180deg)]"
                      )}
                    >
                      {/* ---------- CARD FRONT: MAIN PLAYER PROFILE ---------- */}
                      <section
                        aria-hidden={isFlipped}
                        aria-label={`${entry.player.name} Profile`}
                        style={{
                          backgroundImage: theme.surface,
                          borderColor: theme.ringBorder,
                        }}
                        className={cn(
                          "absolute inset-0 rounded-[22px] border-2 shadow-[0_24px_64px_rgba(0,0,0,0.75)] p-3.5 sm:p-4 flex flex-col justify-between [backface-visibility:hidden]",
                          isHero && isFlipped ? "pointer-events-none" : "pointer-events-auto"
                        )}
                      >
                        {/* Top Portrait Band: Position/Number left, Circular Portrait top-center, OVR/Armband right */}
                        <div className="relative z-10 grid grid-cols-[1fr_auto_1fr] items-start gap-1">
                          <div className="flex flex-col items-start gap-1">
                            <span
                              style={{
                                backgroundColor: theme.badgeBg,
                                borderColor: theme.ringBorder,
                              }}
                              className="px-2 py-0.5 rounded-badge border text-white text-sm font-mono font-bold whitespace-nowrap"
                            >
                              {entry.displaySlotLabel}
                            </span>
                            <span
                              style={{
                                backgroundColor: theme.badgeBg,
                                borderColor: theme.ringBorder,
                              }}
                              className="px-2 py-0.5 rounded-badge border text-white text-sm font-mono font-bold tabular-nums whitespace-nowrap"
                            >
                              #{entry.player.number}
                            </span>
                          </div>

                          <div
                            style={{ borderColor: theme.ringBorder }}
                            className="w-[76px] h-[76px] sm:w-24 sm:h-24 rounded-full border-2 bg-[#0B1324] overflow-hidden shadow-[0_8px_24px_rgba(0,0,0,0.45)] flex items-center justify-center shrink-0"
                          >
                            {!isGeneratedAvatarUrl(entry.player.avatarUrl) ? (
                              <img
                                src={entry.player.avatarUrl}
                                alt={entry.player.name}
                                className="w-full h-full object-cover object-top"
                              />
                            ) : (
                              <InitialsAvatar
                                name={entry.player.name}
                                size={96}
                                className="w-full h-full"
                              />
                            )}
                          </div>

                          <div className="flex flex-col items-end gap-1">
                            <span
                              style={{
                                backgroundColor: theme.badgeBg,
                                borderColor: theme.ringBorder,
                              }}
                              className="px-2 py-0.5 rounded-badge border text-white text-sm font-mono font-bold tabular-nums whitespace-nowrap"
                            >
                              OVR {entry.overall}
                            </span>
                            {entry.player.leadershipRole === "captain" && (
                              <span className="px-2 py-0.5 rounded-badge bg-amber-800 border border-amber-300/80 text-white text-sm font-bold whitespace-nowrap">
                                C
                              </span>
                            )}
                            {entry.player.leadershipRole === "vice_captain" && (
                              <span className="px-2 py-0.5 rounded-badge bg-slate-800 border border-slate-300/80 text-white text-sm font-bold whitespace-nowrap">
                                VC
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Player Identity & Role */}
                        <div
                          style={{ borderColor: theme.divider }}
                          className="relative z-10 border-t pt-2.5 text-center space-y-1"
                        >
                          <h3 className="text-lg sm:text-xl font-black text-white tracking-tight leading-snug break-words">
                            {entry.player.name}
                          </h3>
                          <p className="text-sm font-semibold text-white leading-snug">
                            {entry.roleSummary}
                          </p>
                        </div>

                        {/* Compact Meta Row */}
                        <div className="relative z-10 flex flex-wrap items-center justify-center gap-1.5">
                          <span
                            style={{
                              backgroundColor: theme.badgeBg,
                              borderColor: theme.ringBorder,
                            }}
                            className="px-2 py-0.5 rounded-badge border text-white text-sm font-semibold"
                          >
                            Pos: {entry.player.position}
                          </span>
                          <span
                            style={{
                              backgroundColor: theme.badgeBg,
                              borderColor: theme.ringBorder,
                            }}
                            className="px-2 py-0.5 rounded-badge border text-white text-sm font-semibold"
                          >
                            {entry.player.preferredFoot || "Right"} Foot
                          </span>
                          <span
                            className={cn(
                              "px-2 py-0.5 rounded-badge text-sm font-bold",
                              getReadinessBadgeClasses(entry.readiness)
                            )}
                          >
                            {entry.readiness}
                          </span>
                        </div>

                        {/* Bottom Action: Flip for Attributes */}
                        <div className="relative z-10 pt-1">
                          <button
                            type="button"
                            data-testid="kyt-flip-card-btn"
                            tabIndex={isFlipped ? -1 : 0}
                            onClick={(e) => {
                              e.stopPropagation();
                              setFlippedCardIndex(idx);
                            }}
                            style={{ borderColor: theme.ringBorder }}
                            className="w-full min-h-[44px] px-4 rounded-control bg-[#0B1324] hover:bg-[#13203B] text-white border text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors touch-manipulation cursor-pointer"
                          >
                            <RotateCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Flip for Attributes</span>
                          </button>
                        </div>
                      </section>

                      {/* ---------- CARD BACK: PLAYER ATTRIBUTES ---------- */}
                      <section
                        aria-hidden={!isFlipped}
                        aria-label={`${entry.player.name} Attributes`}
                        style={{
                          backgroundImage: theme.surface,
                          borderColor: theme.ringBorder,
                        }}
                        className={cn(
                          "absolute inset-0 rounded-[22px] border-2 shadow-[0_24px_64px_rgba(0,0,0,0.75)] p-3.5 sm:p-4 flex flex-col justify-between [backface-visibility:hidden] [transform:rotateY(180deg)]",
                          isHero && isFlipped ? "pointer-events-auto" : "pointer-events-none"
                        )}
                      >
                        {/* Back Header */}
                        <div
                          style={{ borderColor: theme.divider }}
                          className="relative z-10 flex items-start justify-between gap-2 pb-2 border-b"
                        >
                          <div className="min-w-0">
                            <h3 className="text-base sm:text-lg font-black text-white leading-tight break-words">
                              #{entry.player.number} {entry.player.name}
                            </h3>
                            <p className="text-sm text-white font-semibold">
                              {entry.displaySlotLabel} — OVR {entry.overall}
                            </p>
                          </div>
                          <span
                            className={cn(
                              "px-2 py-0.5 rounded-badge text-sm font-mono font-bold shrink-0",
                              getReadinessBadgeClasses(entry.readiness)
                            )}
                          >
                            {entry.readiness}
                          </span>
                        </div>

                        {/* Core 6 Attribute Bars */}
                        <div
                          data-testid="kyt-attr-bars"
                          className="relative z-10 grid grid-cols-2 gap-x-3 gap-y-2 my-auto py-1"
                        >
                          {entry.coreAttributes.map((stat) => (
                            <div key={stat.key} className="space-y-1">
                              <div className="flex items-center justify-between gap-1 text-sm">
                                <span className="text-white font-semibold">
                                  {stat.label}
                                </span>
                                <span className="text-white font-mono font-bold tabular-nums">
                                  {stat.value}
                                </span>
                              </div>
                              <div className="h-2 w-full rounded-badge bg-[#0B1324]/70 overflow-hidden">
                                <div
                                  className="h-full rounded-badge bg-white"
                                  style={{ width: `${stat.value}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Secondary / Extra Playable Positions */}
                        <div
                          style={{
                            backgroundColor: theme.badgeBg,
                            borderColor: theme.divider,
                          }}
                          className="relative z-10 p-2.5 rounded-inner border space-y-1"
                        >
                          <div className="text-sm font-semibold text-white">
                            Also Plays
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {entry.secondaryPositions.length > 0 ? (
                              entry.secondaryPositions.map((pos) => (
                                <span
                                  key={pos}
                                  style={{ borderColor: theme.ringBorder }}
                                  className="px-2 py-0.5 rounded-badge bg-[#0B1324] border text-white text-sm font-mono font-bold"
                                >
                                  {pos}
                                </span>
                              ))
                            ) : (
                              <span className="text-sm text-white font-medium">
                                Specialist {entry.player.position}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Back to Profile Button */}
                        <div className="relative z-10 pt-1">
                          <button
                            type="button"
                            data-testid="kyt-flip-back-btn"
                            tabIndex={isFlipped ? 0 : -1}
                            onClick={(e) => {
                              e.stopPropagation();
                              setFlippedCardIndex(null);
                            }}
                            style={{ borderColor: theme.ringBorder }}
                            className="w-full min-h-[44px] px-4 rounded-control bg-[#0B1324] hover:bg-[#13203B] text-white border text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors touch-manipulation cursor-pointer"
                          >
                            <RotateCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Back to Profile</span>
                          </button>
                        </div>
                      </section>
                    </div>
                  </div>
                ) : (
                  /* ==================== TRAILING CASCADING CARD (CLICK TO FOCUS) ==================== */
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={`Focus ${entry.player.name} (${entry.displaySlotLabel})`}
                    onClick={() => goToIndex(idx)}
                    style={{
                      backgroundImage: theme.surface,
                      borderColor: theme.ringBorder,
                    }}
                    className="w-full h-full min-h-[44px] text-sm text-left rounded-[22px] border-2 shadow-[0_18px_44px_rgba(0,0,0,0.6)] transition-transform touch-manipulation cursor-pointer overflow-hidden"
                  >
                    <div
                      aria-hidden="true"
                      className="w-full h-full p-3.5 sm:p-4 flex flex-col justify-between"
                    >
                      {/* Identical Top Portrait Band so Circular Portrait Peeks Cleanly Above Card Ahead */}
                      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-1">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            style={{
                              backgroundColor: theme.badgeBg,
                              borderColor: theme.ringBorder,
                            }}
                            className="px-2 py-0.5 rounded-badge border text-white text-sm font-mono font-bold whitespace-nowrap"
                          >
                            {entry.displaySlotLabel}
                          </span>
                          <span
                            style={{
                              backgroundColor: theme.badgeBg,
                              borderColor: theme.ringBorder,
                            }}
                            className="px-2 py-0.5 rounded-badge border text-white text-sm font-mono font-bold tabular-nums whitespace-nowrap"
                          >
                            #{entry.player.number}
                          </span>
                        </div>

                        <div
                          style={{ borderColor: theme.ringBorder }}
                          className="w-[76px] h-[76px] sm:w-24 sm:h-24 rounded-full border-2 bg-[#0B1324] overflow-hidden shadow-[0_8px_20px_rgba(0,0,0,0.45)] flex items-center justify-center shrink-0"
                        >
                          {!isGeneratedAvatarUrl(entry.player.avatarUrl) ? (
                            <img
                              src={entry.player.avatarUrl}
                              alt=""
                              className="w-full h-full object-cover object-top"
                            />
                          ) : (
                            <InitialsAvatar
                              name={entry.player.name}
                              size={96}
                              className="w-full h-full"
                            />
                          )}
                        </div>

                        <div className="flex flex-col items-end gap-1">
                          <span
                            style={{
                              backgroundColor: theme.badgeBg,
                              borderColor: theme.ringBorder,
                            }}
                            className="px-2 py-0.5 rounded-badge border text-white text-sm font-mono font-bold tabular-nums whitespace-nowrap"
                          >
                            OVR {entry.overall}
                          </span>
                        </div>
                      </div>

                      <div className="text-center space-y-1 my-auto">
                        <div className="text-lg sm:text-xl font-black text-white leading-snug">
                          {entry.player.name}
                        </div>
                        <div className="text-sm font-semibold text-white">
                          {entry.roleSummary}
                        </div>
                      </div>

                      <div className="text-center text-sm font-semibold text-white">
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
