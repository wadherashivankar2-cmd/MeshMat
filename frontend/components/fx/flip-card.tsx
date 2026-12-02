"use client";

import React, { useState } from "react";
import { RotateCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { FX_STRINGS } from "./strings";
import { usePrefersReducedMotion } from "./reduced-motion";
import "./fx.css";

export interface FlipCardPlayer {
  id: string;
  name: string;
  position: string;
  canAlsoPlay?: string[];
}

interface FlipCardProps {
  player: FlipCardPlayer;
  children: React.ReactNode;
}

export function FlipCard({ player, children }: FlipCardProps) {
  const [flipped, setFlipped] = useState(false);
  const reducedMotion = usePrefersReducedMotion();

  const extraPositions = Array.isArray(player.canAlsoPlay)
    ? player.canAlsoPlay.filter((pos) => pos && pos.trim().length > 0)
    : [];

  const toggleFlip = (e: React.SyntheticEvent) => {
    e.stopPropagation();
    setFlipped((prev) => !prev);
  };

  return (
    <div className="flex items-center gap-1.5 w-full min-w-0">
      <div className={cn("flex-1 min-w-0", !reducedMotion && "fx-flip-scene")}>
        <div
          className={cn(!reducedMotion ? "fx-flip-inner" : "grid")}
          data-flipped={flipped ? "true" : "false"}
        >
          {/* Front Face */}
          <div
            aria-hidden={flipped}
            className={cn(
              "flex items-center gap-2.5 min-w-0",
              !reducedMotion ? "fx-flip-face" : "col-start-1 row-start-1",
              flipped ? "opacity-0 pointer-events-none" : "opacity-100"
            )}
          >
            {children}
          </div>

          {/* Back Face */}
          <div
            aria-hidden={!flipped}
            data-testid={`flip-card-back-${player.id}`}
            className={cn(
              "flex flex-col justify-center gap-1 min-w-0 py-0.5",
              !reducedMotion
                ? "fx-flip-face fx-flip-face-back"
                : "col-start-1 row-start-1",
              flipped ? "opacity-100" : "opacity-0 pointer-events-none"
            )}
          >
            <div className="flex items-center justify-between gap-2 min-w-0">
              <span className="text-xs font-bold text-white truncate">
                {player.name}
              </span>
              <span className="px-1.5 py-0.5 rounded text-xs font-mono font-black bg-emerald-400 text-slate-950 uppercase shrink-0">
                {player.position}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1 text-xs">
              {extraPositions.length > 0 ? (
                <>
                  <span className="text-slate-300 font-medium">
                    {FX_STRINGS.flipCard.canAlsoPlayLabel}:
                  </span>
                  {extraPositions.map((pos) => (
                    <span
                      key={pos}
                      className="px-1.5 py-0.5 rounded bg-white/10 text-emerald-200 font-mono font-bold text-xs border border-white/15"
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

      <button
        type="button"
        data-testid={`flip-card-btn-${player.id}`}
        aria-pressed={flipped}
        aria-label={FX_STRINGS.flipCard.flipAriaLabel(player.name, flipped)}
        title={
          flipped
            ? FX_STRINGS.flipCard.flipToFront
            : FX_STRINGS.flipCard.flipToBack
        }
        onPointerDown={(e) => e.stopPropagation()}
        onClick={toggleFlip}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggleFlip(e);
          }
        }}
        className={cn(
          "min-w-[44px] min-h-[44px] shrink-0 flex items-center justify-center rounded-lg border transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400",
          reducedMotion && "transition-none",
          flipped
            ? "bg-emerald-500/20 border-emerald-400/60 text-emerald-200"
            : "bg-white/5 border-white/15 text-slate-300 hover:text-white hover:bg-white/10"
        )}
      >
        <RotateCw className="w-4 h-4" />
      </button>
    </div>
  );
}
