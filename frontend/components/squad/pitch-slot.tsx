"use client";

import React, { memo, useRef, useState } from "react";
import { FormationSlot } from "@/lib/formations";
import { PlayerRosterItem } from "@/lib/api";
import { cn } from "@/lib/utils";
import { TOKEN_SIZE_STYLE, toDisplayCoords } from "@/components/pitch-utils";
import { getPlayerInitials, getAvatarColorClass } from "@/lib/neutral-squad";
import { InitialsAvatar, isGeneratedAvatarUrl } from "@/components/avatars/initials-avatar";
import {
  ATTRIBUTE_CATALOG,
  ATTRIBUTE_KEYS,
  deriveAttributes,
  getSlotFitFeedback,
  overallRating,
  toEnginePlayer,
} from "@/lib/engine";
import { Plus, RotateCw } from "lucide-react";
import { FX_STRINGS } from "@/components/fx/strings";
import { usePrefersReducedMotion } from "@/components/fx/reduced-motion";
import "@/components/fx/fx.css";
import { useAppStore } from "@/lib/app-store";
import { computeManagerFit, formatManagerFit, MANAGER_FIT_LABEL } from "@/lib/manager-fit";

interface PitchSlotProps {
  slot: FormationSlot;
  assignedPlayer?: PlayerRosterItem;
  draggedPlayer?: PlayerRosterItem | null;
  isSelected?: boolean;
  canSwapTarget?: boolean;
  isDropTarget?: boolean;
  isDraggingSource?: boolean;
  isPortrait?: boolean;
  tokenScale?: number;
  showFlipHint?: boolean;
  onDismissFlipHint?: () => void;
  onClick: () => void;
  onPointerStart?: (e: React.PointerEvent, slotId: string) => void;
}

function getPosGroup(label: string): "gk" | "def" | "mid" | "fwd" {
  const l = label.toUpperCase();
  if (l.includes("GK")) return "gk";
  if (["CB", "LB", "RB", "WB", "LWB", "RWB"].some((k) => l.includes(k))) return "def";
  if (["CM", "DM", "AM", "LM", "RM"].some((k) => l.includes(k))) return "mid";
  return "fwd";
}

export const PitchSlot = memo(function PitchSlot({
  slot,
  assignedPlayer,
  draggedPlayer,
  isSelected,
  canSwapTarget = false,
  isDropTarget = false,
  isDraggingSource = false,
  isPortrait,
  tokenScale = 1,
  showFlipHint = false,
  onDismissFlipHint,
  onClick,
  onPointerStart,
}: PitchSlotProps) {
  const { selectedManager } = useAppStore();
  const [flipped, setFlipped] = useState(false);
  const flipPointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const managerFitDelta = assignedPlayer
    ? computeManagerFit(assignedPlayer as unknown as Record<string, unknown>, selectedManager)
    : 0;
  const reducedMotion = usePrefersReducedMotion();
  const isOver = isDropTarget;
  const posGroup = getPosGroup(slot.label);

  const extraPositions =
    assignedPlayer && Array.isArray(assignedPlayer.canAlsoPlay)
      ? assignedPlayer.canAlsoPlay.filter((pos) => pos && pos.trim().length > 0)
      : [];

  const toggleFlip = (e: React.SyntheticEvent) => {
    e.stopPropagation();
    onDismissFlipHint?.();
    setFlipped((prev) => !prev);
  };

  const posColorMap = {
    gk: {
      ring: "border-amber-400 text-amber-200 shadow-[0_0_20px_rgba(245,158,11,0.45)]",
      badge: "bg-amber-400 text-slate-950",
    },
    def: {
      ring: "border-sky-400 text-sky-200 shadow-[0_0_20px_rgba(56,189,248,0.45)]",
      badge: "bg-sky-400 text-slate-950",
    },
    mid: {
      ring: "border-emerald-400 text-emerald-200 shadow-[0_0_20px_rgba(16,185,129,0.45)]",
      badge: "bg-emerald-400 text-slate-950",
    },
    fwd: {
      ring: "border-rose-400 text-rose-200 shadow-[0_0_20px_rgba(251,113,133,0.45)]",
      badge: "bg-rose-400 text-slate-950",
    },
  }[posGroup];

  const clampedX = Math.max(5, Math.min(95, slot.x));
  const clampedY = Math.max(5, Math.min(95, slot.y));
  const displayPos = toDisplayCoords(clampedX, clampedY, !!isPortrait);

  const dragFit = isOver && draggedPlayer ? getSlotFitFeedback(draggedPlayer, slot.label) : null;

  return (
    <div
      style={{
        left: `${displayPos.x}%`,
        top: `${displayPos.y}%`,
        transform:
          tokenScale !== 1
            ? `translate(-50%, -50%) scale(${tokenScale})`
            : "translate(-50%, -50%)",
      }}
      data-testid={`pitch-slot-${slot.id}`}
      data-drop-slot-id={slot.id}
      className={cn(
        "absolute select-none pointer-events-none transition-opacity duration-150",
        isDraggingSource && "opacity-45",
        isOver && "z-30",
        flipped && "z-30"
      )}
    >
      {dragFit && (
        <div
          data-testid={`fit-feedback-${slot.id}`}
          className={cn(
            "absolute -top-7 left-1/2 -translate-x-1/2 z-40 px-2 py-0.5 rounded-badge text-xs font-mono font-black whitespace-nowrap shadow-xl border pointer-events-none",
            dragFit.status === "out_of_position"
              ? "bg-amber-500 text-slate-950 border-amber-200"
              : "bg-emerald-500 text-slate-950 border-emerald-200"
          )}
        >
          {dragFit.label}
        </div>
      )}
      {assignedPlayer ? (
        <div className="relative flex flex-col items-center">
          {showFlipHint && !reducedMotion && (
            <div
              data-testid="flip-hint-tooltip"
              role="status"
              className="absolute -top-9 left-1/2 -translate-x-1/2 z-40 px-2.5 py-1 rounded-lg bg-slate-950/95 text-emerald-200 border border-emerald-400/60 text-xs font-semibold whitespace-nowrap shadow-xl pointer-events-none"
            >
              {FX_STRINGS.flipCard.flipHint}
            </div>
          )}
          {/* 44px tap-target flip button at token corner, separate from drag/assign handlers */}
          <button
            type="button"
            data-testid={`flip-token-btn-${assignedPlayer.id}`}
            aria-pressed={flipped}
            aria-label={FX_STRINGS.flipCard.flipAriaLabel(assignedPlayer.name, flipped)}
            title={flipped ? FX_STRINGS.flipCard.flipToFront : FX_STRINGS.flipCard.flipToBack}
            onPointerDown={(e) => {
              flipPointerStartRef.current = { x: e.clientX, y: e.clientY };
              if (!flipped) onPointerStart?.(e, slot.id);
            }}
            onClick={(e) => {
              const start = flipPointerStartRef.current;
              flipPointerStartRef.current = null;
              if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) {
                e.stopPropagation();
                return;
              }
              toggleFlip(e);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                toggleFlip(e);
              }
            }}
            className="absolute -top-2 -left-2 z-30 min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer pointer-events-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-control"
          >
            <span
              className={cn(
                "w-6 h-6 sm:w-7 sm:h-7 rounded-control border-2 flex items-center justify-center shadow-lg transition-colors",
                reducedMotion && "transition-none",
                flipped
                  ? "bg-emerald-500 text-slate-950 border-emerald-200"
                  : "bg-slate-900/95 text-emerald-300 border-emerald-400/75 hover:bg-emerald-500 hover:text-slate-950 hover:border-emerald-200"
              )}
            >
              <RotateCw className="w-3.5 h-3.5" />
            </span>
          </button>

          <div className={cn("relative z-10 pointer-events-none", !reducedMotion && "fx-flip-scene")}>
            <div
              className={cn("pointer-events-none", !reducedMotion ? "fx-flip-inner" : "grid")}
              data-flipped={flipped ? "true" : "false"}
            >
              {/* FRONT FACE: Draggable & clickable token */}
              <div
                role="button"
                tabIndex={flipped ? -1 : 0}
                aria-hidden={flipped}
                aria-pressed={Boolean(isSelected)}
                data-selected={isSelected ? "true" : "false"}
                aria-label={`${assignedPlayer.name}, ${slot.label}`}
                onPointerDown={(e) => {
                  if (!flipped) onPointerStart?.(e, slot.id);
                }}
                onDragStart={(e) => e.preventDefault()}
                onClick={() => {
                  if (!flipped) onClick();
                }}
                onKeyDown={(e) => {
                  if (!flipped && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    onClick();
                  }
                }}
                className={cn(
                  "group min-w-[44px] min-h-[44px] flex flex-col items-center justify-center cursor-grab active:cursor-grabbing transition-all duration-200 ease-out touch-manipulation pointer-events-none",
                  "hover:-translate-y-1.5 hover:scale-105 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-control",
                  !reducedMotion ? "fx-flip-face" : "col-start-1 row-start-1",
                  flipped ? "opacity-0 pointer-events-none" : "opacity-100"
                )}
              >
                <div className="flex flex-col items-center">
                  {/* Jersey Disc or Photo with Position Ring & Captain/VC Glow */}
                  <div className="relative pointer-events-auto">
                    <div
                      style={TOKEN_SIZE_STYLE}
                      data-testid={`token-photo-box-${assignedPlayer.id}`}
                      className={cn(
                        "relative rounded-full border-2 flex items-center justify-center font-black shadow-2xl transition-all duration-200 overflow-hidden",
                        getAvatarColorClass(assignedPlayer.name || assignedPlayer.id),
                        assignedPlayer.leadershipRole === "captain"
                          ? "border-amber-300 ring-4 ring-amber-400/90 shadow-[0_0_22px_rgba(251,191,36,0.75)]"
                          : assignedPlayer.leadershipRole === "vice_captain"
                            ? "border-white ring-4 ring-slate-200/90 shadow-[0_0_20px_rgba(226,232,240,0.7)]"
                            : posColorMap.ring,
                        isOver
                          ? "border-emerald-400 ring-2 ring-emerald-400 scale-110 shadow-[0_0_24px_rgba(16,185,129,0.65)]"
                          : isSelected
                            ? "border-amber-300 ring-4 ring-amber-300/90 scale-110 shadow-[0_0_26px_rgba(251,191,36,0.9)]"
                            : canSwapTarget
                              ? "ring-2 ring-emerald-300/75"
                              : "group-hover:ring-2 group-hover:ring-white/50"
                      )}
                    >
                      {!isGeneratedAvatarUrl(assignedPlayer.avatarUrl) ? (
                        <img
                          src={assignedPlayer.avatarUrl}
                          alt={assignedPlayer.name}
                          width={64}
                          height={64}
                          draggable={false}
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <InitialsAvatar name={assignedPlayer.name} size={64} className="w-full h-full" />
                      )}
                    </div>

                    {/* Small Jersey Number Badge */}
                    <span className="absolute -bottom-1 -right-1 z-20 px-1 py-0.5 rounded-badge text-[11px] font-mono font-black bg-slate-950 text-amber-300 border border-amber-400/85 shadow-[0_2px_6px_rgba(0,0,0,0.95)] leading-none">
                      #{assignedPlayer.number}
                    </span>

                    {/* 20px Circular Captain (C) / Vice-Captain (VC) Badge on top-right with glow */}
                    {assignedPlayer.leadershipRole === "captain" && (
                      <span
                        title="Team Captain (C)"
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full flex items-center justify-center text-xs font-mono font-black bg-gradient-to-br from-amber-300 via-amber-400 to-yellow-500 text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.95)] border border-amber-200 ring-2 ring-slate-950 z-20"
                      >
                        C
                      </span>
                    )}
                    {assignedPlayer.leadershipRole === "vice_captain" && (
                      <span
                        title="Vice-Captain (VC)"
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-mono font-black bg-gradient-to-br from-white via-slate-100 to-slate-300 text-slate-950 shadow-[0_0_12px_rgba(255,255,255,0.9)] border border-white ring-2 ring-slate-950 z-20"
                      >
                        VC
                      </span>
                    )}

                    {/* Struggle indicator dot if reports exist */}
                    {assignedPlayer.reportCount > 0 && (
                      <span
                        title={`${assignedPlayer.reportCount} struggle reports`}
                        className="absolute -bottom-1 -left-1 w-4 h-4 rounded-full bg-warn text-slate-950 text-xs font-black flex items-center justify-center shadow-lg border border-black/40 z-10"
                      >
                        !
                      </span>
                    )}
                  </div>

                  {/* Player Name Badge */}
                  <div
                    className={cn(
                      "mt-0.5 px-1.5 sm:px-2 py-0 sm:py-0.5 rounded-badge text-[12px] sm:text-xs leading-tight font-bold text-center truncate max-w-[64px] sm:max-w-[105px] shadow-xl backdrop-blur-md transition-all border",
                      isSelected
                        ? "bg-emerald-400 text-slate-950 border-emerald-400"
                        : "bg-slate-950/90 text-white/95 border-white/25 group-hover:bg-slate-900 group-hover:border-emerald-400 group-hover:text-emerald-300"
                    )}
                  >
                    {assignedPlayer.name ? assignedPlayer.name.split(" ")[0] : "?"}
                  </div>
                </div>
              </div>

              {/* BACK FACE: Name, Position, OVR, and canAlsoPlay */}
              <div
                aria-hidden={!flipped}
                data-testid={`flip-token-back-${assignedPlayer.id}`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={toggleFlip}
                className={cn(
                  "min-w-[118px] max-w-[144px] rounded-xl bg-slate-950/95 border border-emerald-400/60 p-2 shadow-2xl flex flex-col gap-1 text-left cursor-pointer",
                  !reducedMotion ? "fx-flip-face fx-flip-face-back" : "col-start-1 row-start-1",
                  flipped ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
                )}
              >
                <div className="flex items-center justify-between gap-1.5 min-w-0">
                  <span className="text-xs font-bold text-white truncate">
                    {assignedPlayer.name}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      data-testid={`token-ovr-${assignedPlayer.id}`}
                      className="px-1 py-0.5 rounded-badge text-xs font-mono font-black bg-emerald-500 text-slate-950 shrink-0 leading-none"
                    >
                      {overallRating(toEnginePlayer(assignedPlayer).value, slot.label).value}
                    </span>
                    <span
                      data-testid={`token-fit-${assignedPlayer.id}`}
                      title={MANAGER_FIT_LABEL}
                      aria-label={`${MANAGER_FIT_LABEL}: ${formatManagerFit(managerFitDelta)}`}
                      className={cn(
                        "px-1 py-0.5 rounded-badge text-xs font-mono font-bold border leading-none",
                        managerFitDelta > 0
                          ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/35"
                          : managerFitDelta < 0
                            ? "bg-amber-500/15 text-amber-200/80 border-amber-400/30"
                            : "bg-white/10 text-muted border-white/15"
                      )}
                    >
                      {formatManagerFit(managerFitDelta)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <span className="px-1 py-0.5 rounded-badge text-xs font-mono font-black bg-emerald-400/20 text-emerald-300 border border-emerald-400/40 uppercase leading-none">
                    {assignedPlayer.position}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1 text-xs leading-tight">
                  {extraPositions.length > 0 ? (
                    <>
                      <span className="text-slate-300 font-medium">
                        {FX_STRINGS.flipCard.canAlsoPlayLabel}:
                      </span>
                      {extraPositions.map((pos) => (
                        <span
                          key={pos}
                          className="px-1 py-0.5 rounded-badge bg-white/10 text-emerald-200 font-mono font-bold text-xs border border-white/15"
                        >
                          {pos}
                        </span>
                      ))}
                    </>
                  ) : (
                    <span className="text-slate-300 text-xs">
                      {FX_STRINGS.flipCard.noExtraPositions}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* EMPTY SLOT TARGET - Direct click-to-add */
        <div
          role="button"
          tabIndex={0}
          aria-label={`Empty ${slot.label} slot`}
          onClick={onClick}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onClick();
            }
          }}
          className={cn(
            "group min-w-[44px] min-h-[44px] flex flex-col items-center justify-center cursor-pointer pointer-events-auto touch-manipulation transition-all duration-200 ease-out",
            "hover:-translate-y-1.5 hover:scale-105 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-control"
          )}
        >
          <div className="flex flex-col items-center">
            <div
              style={TOKEN_SIZE_STYLE}
              className={cn(
                "rounded-full border-2 border-dashed flex flex-col items-center justify-center transition-all duration-200",
                isOver
                  ? "border-emerald-400 bg-emerald-500/35 scale-110 ring-2 ring-emerald-400 shadow-[0_0_24px_rgba(16,185,129,0.6)]"
                  : isSelected
                    ? "border-primary bg-primary/35 scale-105 shadow-[0_0_24px_rgba(16,185,129,0.6)]"
                    : canSwapTarget
                      ? "border-emerald-300 bg-emerald-500/25 ring-2 ring-emerald-400/70 scale-105 shadow-[0_0_18px_rgba(16,185,129,0.45)]"
                      : "border-white/60 bg-black/55 hover:border-emerald-400 hover:bg-black/75 shadow-xl hover:shadow-[0_0_20px_rgba(16,185,129,0.4)]"
              )}
              title={canSwapTarget ? `Tap to move selected player to ${slot.label}` : `Click to assign player to ${slot.label}`}
            >
              <Plus className="w-5 h-5 sm:w-6 sm:h-6 text-white group-hover:text-emerald-300 transition-colors" />
            </div>

            {/* Slot Role Label */}
            <span className="mt-1.5 px-2.5 py-0.5 rounded-badge text-xs font-mono font-black bg-black/85 text-white/95 border border-white/25 uppercase shadow-md group-hover:border-emerald-400">
              {slot.label}
            </span>
          </div>
        </div>
      )}
    </div>
  );
});
