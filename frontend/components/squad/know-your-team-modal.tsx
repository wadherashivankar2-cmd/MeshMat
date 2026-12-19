"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AvailabilityStatus, PlayerRosterItem } from "@/lib/api";
import type { FormationSlot } from "@/lib/formations";
import type { MatchFormat } from "@/lib/formats";
import { useDialogFocusTrap } from "@/components/ui/bottom-sheet";
import { useAnimatedPresence } from "@/lib/use-animated-presence";
import { InitialsAvatar, isGeneratedAvatarUrl } from "@/components/avatars/initials-avatar";
import { prefersReducedMotion } from "@/components/fx/reduced-motion";
import {
  buildKnowYourTeamLineup,
  computeCardProximityGlow,
  getPositionalCardTheme,
  groupLineupIntoTacticalLines,
  type KnowYourTeamEntry,
  type TacticalLineUnit,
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

const DRAG_SWIPE_THRESHOLD_PX = 56;
const DRAG_DEADZONE_PX = 8;
const WHEEL_STEP_THRESHOLD = 75;
const WHEEL_COOLDOWN_MS = 240;
const GLOW_PROXIMITY_PX = 260;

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
  const { rendered, isExiting } = useAnimatedPresence(isOpen, 150);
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

  const lines = useMemo<TacticalLineUnit[]>(
    () => groupLineupIntoTacticalLines(lineup),
    [lineup]
  );

  const totalLines = lines.length;
  const [lineIndex, setLineIndex] = useState(0);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [flippedCards, setFlippedCards] = useState<Record<string, boolean>>({});
  const [reducedMotion, setReducedMotion] = useState(false);

  const cardWrapperRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const glowRafRef = useRef<number | null>(null);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);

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

  const activeLineIndex =
    totalLines > 0 ? ((lineIndex % totalLines) + totalLines) % totalLines : 0;
  const activeLine = lines[activeLineIndex];

  // Reset to Goalkeeper slide (index 0) and unflipped cards whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    setLineIndex(0);
    setDragOffsetPx(0);
    setIsDragging(false);
    setFlippedCards({});
    setReducedMotion(prefersReducedMotion());
  }, [isOpen, totalLines]);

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
      if (glowRafRef.current !== null) cancelAnimationFrame(glowRafRef.current);
    };
  }, []);

  const clearCardGlows = useCallback(() => {
    if (glowRafRef.current !== null) {
      cancelAnimationFrame(glowRafRef.current);
      glowRafRef.current = null;
    }
    lastPointerRef.current = null;
    Object.values(cardWrapperRefs.current).forEach((el) => {
      if (!el) return;
      el.style.setProperty("--glow-alpha", "0");
      el.style.transform = "perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)";
    });
  }, []);

  const updateCardGlows = useCallback(
    (clientX: number, clientY: number) => {
      if (reducedMotion) return;
      lastPointerRef.current = { x: clientX, y: clientY };
      if (glowRafRef.current !== null) return;

      glowRafRef.current = requestAnimationFrame(() => {
        glowRafRef.current = null;
        const pt = lastPointerRef.current;
        if (!pt) return;

        Object.values(cardWrapperRefs.current).forEach((el) => {
          if (!el) return;
          const rect = el.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) return;
          const glow = computeCardProximityGlow(
            pt.x,
            pt.y,
            rect,
            GLOW_PROXIMITY_PX
          );
          el.style.setProperty("--glow-x", `${glow.localX}px`);
          el.style.setProperty("--glow-y", `${glow.localY}px`);
          el.style.setProperty("--glow-alpha", String(glow.intensity));
          if (glow.intensity > 0) {
            const centerX = rect.left + rect.width / 2;
            const centerY = rect.top + rect.height / 2;
            const relX = Math.max(-1, Math.min(1, (pt.x - centerX) / Math.max(1, rect.width / 2)));
            const relY = Math.max(-1, Math.min(1, (pt.y - centerY) / Math.max(1, rect.height / 2)));
            const rx = -relY * 10 * glow.intensity;
            const ry = relX * 10 * glow.intensity;
            const ty = -glow.intensity * 4;
            el.style.transform = `perspective(1000px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(${ty.toFixed(1)}px)`;
          } else {
            el.style.transform = "perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)";
          }
        });
      });
    },
    [reducedMotion]
  );

  // Clear stale glow values when switching tactical lines
  useEffect(() => {
    clearCardGlows();
  }, [activeLineIndex, clearCardGlows]);

  const stepLine = useCallback(
    (delta: number) => {
      if (totalLines <= 1 || delta === 0) return;
      setLineIndex((prev) => ((prev + delta) % totalLines + totalLines) % totalLines);
    },
    [totalLines]
  );

  const goToLine = useCallback(
    (targetIdx: number) => {
      if (totalLines <= 1) return;
      const clamped = ((targetIdx % totalLines) + totalLines) % totalLines;
      setLineIndex(clamped);
    },
    [totalLines]
  );

  const toggleCardFlip = useCallback((cardKey: string, nextFlipped?: boolean) => {
    setFlippedCards((prev) => ({
      ...prev,
      [cardKey]: nextFlipped !== undefined ? nextFlipped : !prev[cardKey],
    }));
  }, []);

  // Left / Right keyboard arrow navigation across tactical lines
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        stepLine(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepLine(-1);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, stepLine]);

  // Calibrated pointer/touch swipe across tactical lines + cursor proximity glow
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (totalLines <= 1) return;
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
    if (e.pointerType !== "touch") {
      updateCardGlows(e.clientX, e.clientY);
    }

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

    const clampedShift = Math.max(-72, Math.min(72, dxTotal * 0.45));
    setDragOffsetPx(clampedShift);
  };

  const finishPointerDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const ps = pointerStateRef.current;
    if (!ps || !ps.active || ps.pointerId !== e.pointerId) return;
    pointerStateRef.current = null;

    if (!ps.movedPastDeadzone) {
      setDragOffsetPx(0);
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
    const projectedDx = dxTotal + ps.velocityPxPerMs * 110;

    setIsDragging(false);
    setDragOffsetPx(0);

    if (projectedDx <= -DRAG_SWIPE_THRESHOLD_PX) {
      stepLine(1);
    } else if (projectedDx >= DRAG_SWIPE_THRESHOLD_PX) {
      stepLine(-1);
    }
  };

  // Debounced horizontal/vertical wheel step
  const handleStageWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (totalLines <= 1) return;
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    const delta = e.deltaX;
    if (Math.abs(delta) < 2) return;

    wheelAccumRef.current += delta;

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
      stepLine(dir);
    }
  };

  if (!rendered || totalLines === 0 || !activeLine) return null;

  const lineAnchorEntry = activeLine.entries[0];
  const lineTheme = getPositionalCardTheme(lineAnchorEntry.displaySlotLabel);

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Know Your Team"
      data-testid="know-your-team-modal"
      tabIndex={-1}
      className={cn(
        "fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#060B14] text-white select-none focus:outline-none",
        isExiting ? "animate-modal-out pointer-events-none" : "animate-modal-in"
      )}
    >
      {/* Pure CSS Symmetrical Radial Glow Backdrop (zero dithering/noise) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[780px] h-[540px] blur-3xl opacity-85 transition-colors duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            background: `radial-gradient(ellipse at 50% 48%, ${lineTheme.accentGlow} 0%, rgba(250, 204, 21, 0.14) 44%, rgba(6, 11, 20, 0) 75%)`,
          }}
        />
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
            Line {activeLineIndex + 1} / {totalLines}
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

      {/* Active Tactical Line Stage */}
      <div
        data-testid="kyt-carousel-stage"
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={finishPointerDrag}
        onPointerCancel={finishPointerDrag}
        onPointerLeave={clearCardGlows}
        onWheel={handleStageWheel}
        style={{
          touchAction: "pan-y",
        }}
        className="relative z-10 flex-1 min-h-0 w-full overflow-y-auto flex flex-col items-center justify-start sm:justify-center px-3 sm:px-6 py-4 cursor-grab active:cursor-grabbing"
      >
        {/* Tactical Line Banner */}
        <div
          data-testid="kyt-line-header"
          className="mb-4 flex flex-wrap items-center justify-center gap-2.5 text-center"
        >
          <h3
            data-testid="kyt-line-title"
            className="text-xl sm:text-2xl font-black tracking-tight text-white"
          >
            {activeLine.title}
          </h3>
          <span className="px-2.5 py-0.5 rounded-badge bg-[#131E33] border border-yellow-300/60 text-yellow-200 text-sm font-mono font-bold tabular-nums">
            {activeLine.entries.length}{" "}
            {activeLine.entries.length === 1 ? "Player" : "Players"}
          </span>
        </div>

        {/* Tactical Line Cards Single Horizontal Row */}
        <div
          key={activeLine.id}
          data-testid={`kyt-line-slide-${activeLine.id}`}
          style={{
            transform: `translate3d(${dragOffsetPx}px, 0px, 0px)`,
            transition:
              isDragging || reducedMotion
                ? "none"
                : "transform 340ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
          className={cn(
            "flex flex-nowrap items-center gap-3 overflow-x-auto px-2 py-2 w-full max-w-[1360px] my-auto",
            activeLine.entries.length >= 5
              ? "justify-start xl:justify-center"
              : "justify-start md:justify-center"
          )}
        >
          {activeLine.entries.map((entry) => {
            const cardKey = `${entry.slot.id}-${entry.player.id}`;
            const isFlipped = Boolean(flippedCards[cardKey]);
            const theme = getPositionalCardTheme(entry.displaySlotLabel);

            return (
              <div
                key={cardKey}
                ref={(el) => {
                  cardWrapperRefs.current[cardKey] = el;
                }}
                data-testid={`kyt-player-card-${entry.slot.id}`}
                onPointerLeave={(e) => {
                  const el = e.currentTarget;
                  el.style.setProperty("--glow-alpha", "0");
                  el.style.transform = "perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)";
                }}
                style={{
                  boxShadow:
                    "0 0 28px rgba(250, 204, 21, calc(var(--glow-alpha, 0) * 0.45)), 0 22px 48px rgba(0, 0, 0, 0.68)",
                  transformStyle: "preserve-3d",
                }}
                className={cn(
                  "group relative shrink-0 rounded-[24px] p-[2.5px] bg-white/15 focus-within:ring-2 focus-within:ring-yellow-300 transition-[box-shadow,transform] duration-200 ease-out",
                  activeLine.entries.length === 1
                    ? "w-[280px] sm:w-[320px] h-[420px] sm:h-[440px]"
                    : "w-[228px] sm:w-[238px] lg:w-[248px] h-[396px] sm:h-[416px]"
                )}
              >
                {/* Cursor-Proximity Golden-Yellow Glowing Border Layer */}
                <div
                  aria-hidden="true"
                  style={{
                    background:
                      "radial-gradient(240px circle at var(--glow-x, 50%) var(--glow-y, 50%), rgba(253, 224, 71, 1) 0%, rgba(250, 204, 21, 0.88) 34%, rgba(234, 179, 8, 0.25) 64%, transparent 86%)",
                    opacity: "var(--glow-alpha, 0)",
                  }}
                  className="pointer-events-none absolute inset-0 rounded-[24px] transition-opacity duration-150"
                />

                {/* Static Hover/Focus Fallback Golden Border for Reduced Motion */}
                {reducedMotion && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-[24px] border-2 border-yellow-300/0 group-hover:border-yellow-300/90 group-focus-within:border-yellow-300/90 transition-colors"
                  />
                )}

                {/* 3D Independent Flip Card */}
                <div
                  className="relative z-10 w-full h-full"
                  style={{ perspective: "1200px" }}
                >
                  <div
                    className={cn(
                      "relative w-full h-full [transform-style:preserve-3d]",
                      reducedMotion
                        ? ""
                        : "transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                      isFlipped && "[transform:rotateY(180deg)]"
                    )}
                  >
                    {/* ---------- CARD FRONT: PLAYER PROFILE ---------- */}
                    <section
                      aria-hidden={isFlipped}
                      aria-label={`${entry.player.name} Profile`}
                      style={{
                        backgroundImage: theme.surface,
                        borderColor: theme.ringBorder,
                      }}
                      className={cn(
                        "absolute inset-0 rounded-[21.5px] border p-3 sm:p-3.5 flex flex-col justify-between overflow-hidden [backface-visibility:hidden]",
                        isFlipped ? "pointer-events-none" : "pointer-events-auto"
                      )}
                    >
                      {/* Subtle Interior Golden Cursor Sheen */}
                      <div
                        aria-hidden="true"
                        style={{
                          background:
                            "radial-gradient(240px circle at var(--glow-x, 50%) var(--glow-y, 50%), rgba(254, 240, 138, 0.16) 0%, transparent 65%)",
                          opacity: "var(--glow-alpha, 0)",
                        }}
                        className="pointer-events-none absolute inset-0 rounded-[21.5px]"
                      />

                      {/* Top Portrait Band */}
                      <div className="relative z-10 flex items-start justify-between gap-1">
                        <div className="flex flex-col items-start gap-1 shrink-0">
                          <span
                            style={{
                              backgroundColor: theme.badgeBg,
                              borderColor: theme.ringBorder,
                            }}
                            className="px-1.5 py-0.5 rounded-badge border text-white text-sm font-mono font-bold whitespace-nowrap"
                          >
                            {entry.displaySlotLabel}
                          </span>
                          <span
                            style={{
                              backgroundColor: theme.badgeBg,
                              borderColor: theme.ringBorder,
                            }}
                            className="px-1.5 py-0.5 rounded-badge border text-white text-sm font-mono font-bold tabular-nums whitespace-nowrap"
                          >
                            #{entry.player.number}
                          </span>
                        </div>

                        <div
                          style={{ borderColor: theme.ringBorder }}
                          className="w-24 h-24 sm:w-28 sm:h-28 rounded-full border-2 bg-[#0B1324] overflow-hidden shadow-[0_8px_24px_rgba(0,0,0,0.45)] flex items-center justify-center shrink-0"
                        >
                          {!isGeneratedAvatarUrl(entry.player.avatarUrl) ? (
                            <img
                              src={entry.player.avatarUrl}
                              alt={entry.player.name}
                              width={112}
                              height={112}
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

                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span
                            style={{
                              backgroundColor: theme.badgeBg,
                              borderColor: theme.ringBorder,
                            }}
                            className="px-1.5 py-0.5 rounded-badge border text-white text-sm font-mono font-bold tabular-nums whitespace-nowrap"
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
                        <h4 className="text-lg font-black text-white tracking-tight leading-snug break-words">
                          {entry.player.name}
                        </h4>
                        <p className="text-sm font-semibold text-white leading-snug break-words">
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
                          className="px-2 py-0.5 rounded-badge border text-white text-sm font-semibold whitespace-nowrap"
                        >
                          Pos: {entry.player.position}
                        </span>
                        <span
                          style={{
                            backgroundColor: theme.badgeBg,
                            borderColor: theme.ringBorder,
                          }}
                          className="px-2 py-0.5 rounded-badge border text-white text-sm font-semibold whitespace-nowrap"
                        >
                          {entry.player.preferredFoot || "Right"} Foot
                        </span>
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-badge text-sm font-bold whitespace-nowrap",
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
                            toggleCardFlip(cardKey, true);
                          }}
                          style={{ borderColor: theme.ringBorder }}
                          className="w-full min-h-[44px] px-4 rounded-control bg-[#0B1324] hover:bg-[#13203B] text-white border text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors touch-manipulation cursor-pointer"
                        >
                          <RotateCw
                            className="w-4 h-4 shrink-0"
                            aria-hidden="true"
                          />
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
                        "absolute inset-0 rounded-[21.5px] border p-3.5 sm:p-4 flex flex-col justify-between overflow-hidden [backface-visibility:hidden] [transform:rotateY(180deg)]",
                        isFlipped ? "pointer-events-auto" : "pointer-events-none"
                      )}
                    >
                      {/* Subtle Interior Golden Cursor Sheen */}
                      <div
                        aria-hidden="true"
                        style={{
                          background:
                            "radial-gradient(240px circle at var(--glow-x, 50%) var(--glow-y, 50%), rgba(254, 240, 138, 0.16) 0%, transparent 65%)",
                          opacity: "var(--glow-alpha, 0)",
                        }}
                        className="pointer-events-none absolute inset-0 rounded-[21.5px]"
                      />

                      {/* Back Header */}
                      <div
                        style={{ borderColor: theme.divider }}
                        className="relative z-10 flex items-start justify-between gap-2 pb-2 border-b"
                      >
                        <div className="min-w-0">
                          <h4 className="text-base font-black text-white leading-tight break-words">
                            #{entry.player.number} {entry.player.name}
                          </h4>
                          <p className="text-sm text-white font-semibold">
                            {entry.displaySlotLabel} — OVR {entry.overall}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-badge text-sm font-mono font-bold shrink-0 whitespace-nowrap",
                            getReadinessBadgeClasses(entry.readiness)
                          )}
                        >
                          {entry.readiness}
                        </span>
                      </div>

                      {/* Core 6 Attribute Bars */}
                      <div
                        data-testid="kyt-attr-bars"
                        className="relative z-10 grid grid-cols-2 gap-x-2.5 gap-y-2 my-auto py-1"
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
                                className="px-2 py-0.5 rounded-badge bg-[#0B1324] border text-white text-sm font-mono font-bold whitespace-nowrap"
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
                            toggleCardFlip(cardKey, false);
                          }}
                          style={{ borderColor: theme.ringBorder }}
                          className="w-full min-h-[44px] px-4 rounded-control bg-[#0B1324] hover:bg-[#13203B] text-white border text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors touch-manipulation cursor-pointer"
                        >
                          <RotateCw
                            className="w-4 h-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Back to Profile</span>
                        </button>
                      </div>
                    </section>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Controls & Tactical Line Scrubber Bar */}
      <footer className="relative z-20 shrink-0 px-3 sm:px-6 py-3 border-t border-white/10 bg-[#070D18] space-y-2.5">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <button
            type="button"
            data-testid="kyt-prev-btn"
            onClick={() => stepLine(-1)}
            disabled={totalLines <= 1}
            className="min-h-[44px] min-w-[44px] px-4 rounded-control bg-[#131E33] hover:bg-[#1C2C49] text-white border border-white/25 text-sm font-semibold transition-colors touch-manipulation cursor-pointer disabled:opacity-40 shrink-0"
          >
            Prev
          </button>

          <div className="text-center text-sm font-semibold text-slate-200">
            <span>{activeLine.title}</span>
            <span className="mx-2 text-slate-400" aria-hidden="true">
              /
            </span>
            <span className="font-mono">{activeLine.shortLabel}</span>
          </div>

          <button
            type="button"
            data-testid="kyt-next-btn"
            onClick={() => stepLine(1)}
            disabled={totalLines <= 1}
            className="min-h-[44px] min-w-[44px] px-4 rounded-control bg-[#131E33] hover:bg-[#1C2C49] text-white border border-white/25 text-sm font-semibold transition-colors touch-manipulation cursor-pointer disabled:opacity-40 shrink-0"
          >
            Next
          </button>
        </div>

        {/* Tactical Line Scrubber Bar */}
        <nav
          aria-label="Tactical line scrubber"
          data-testid="kyt-position-scrubber"
          className="max-w-5xl mx-auto flex items-center sm:justify-center gap-1.5 overflow-x-auto pb-1"
        >
          {lines.map((line, idx) => {
            const isCurrent = idx === activeLineIndex;
            return (
              <button
                key={line.id}
                type="button"
                data-testid={`kyt-scrubber-btn-${idx}`}
                aria-current={isCurrent ? "true" : undefined}
                aria-label={`Show ${line.title}: ${line.shortLabel}`}
                onClick={() => goToLine(idx)}
                className={cn(
                  "min-h-[44px] min-w-[44px] px-3 rounded-control text-sm font-mono font-bold transition-colors touch-manipulation cursor-pointer shrink-0 whitespace-nowrap",
                  isCurrent
                    ? "bg-emerald-700 text-white border border-yellow-300"
                    : "bg-[#121D30] hover:bg-[#1B2B46] text-slate-200 border border-white/20"
                )}
              >
                {line.shortLabel}
              </button>
            );
          })}
        </nav>
      </footer>
    </div>
  );
}
