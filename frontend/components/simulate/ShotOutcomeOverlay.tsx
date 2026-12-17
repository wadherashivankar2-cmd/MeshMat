"use client";

import React from "react";
import { cn } from "@/lib/utils";

export type NonGoalShotOutcome = "saved" | "off_target" | "blocked";

export interface ShotOutcomeOverlayProps {
  outcome: NonGoalShotOutcome;
  fading: boolean;
}

/**
 * Non-blocking GPU-accelerated pitch overlay for non-goal shot resolutions
 * (keeper save vs. missed/blocked shot). Respects prefers-reduced-motion via parent guard.
 */
export function ShotOutcomeOverlay({ outcome, fading }: ShotOutcomeOverlayProps) {
  const isSaved = outcome === "saved";
  const label = isSaved ? "SAVED" : outcome === "blocked" ? "NO GOAL" : "MISSED";

  return (
    <div
      data-testid="shot-outcome-overlay"
      data-outcome={outcome}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 z-[45] flex items-center justify-center p-4 select-none transition-[opacity,transform] duration-[260ms] ease-[var(--ease-exit)] motion-reduce:transition-none",
        fading ? "opacity-0 scale-95" : "opacity-100 scale-100"
      )}
    >
      <div className="relative flex flex-col items-center justify-center">
        {isSaved && (
          <div
            className="absolute inset-0 m-auto w-24 h-24 rounded-full border-2 border-amber-400/75 animate-shot-save-ring motion-reduce:animate-none"
          />
        )}

        <div
          className={cn(
            "relative flex flex-col items-center gap-2 px-5 py-3.5 rounded-inner bg-slate-950/92 border shadow-[0_18px_48px_rgba(0,0,0,0.65)] backdrop-blur-md",
            isSaved
              ? "border-amber-400/70 animate-shot-save-pop motion-reduce:animate-none"
              : "border-rose-400/70 animate-shot-miss-shake motion-reduce:animate-none"
          )}
        >
          {isSaved ? (
            <svg
              viewBox="0 0 96 68"
              className="w-20 h-14 overflow-visible drop-shadow-[0_4px_12px_rgba(251,191,36,0.3)]"
            >
              {/* Left keeper glove */}
              <path
                d="M14 48 L12 31 C12 24 17 19 22 20 C24 15 29 14 32 18 L34 27 L39 24 C42 23 44 26 42 30 L34 40 L31 50 Z"
                fill="#f8fafc"
                stroke="#0f172a"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path d="M14 48 L31 50 L30 57 L15 55 Z" fill="#10b981" stroke="#0f172a" strokeWidth="2" strokeLinejoin="round" />

              {/* Right keeper glove */}
              <path
                d="M82 48 L84 31 C84 24 79 19 74 20 C72 15 67 14 64 18 L62 27 L57 24 C54 23 52 26 54 30 L62 40 L65 50 Z"
                fill="#f8fafc"
                stroke="#0f172a"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path d="M82 48 L65 50 L66 57 L81 55 Z" fill="#10b981" stroke="#0f172a" strokeWidth="2" strokeLinejoin="round" />

              {/* Caught football */}
              <circle cx="48" cy="34" r="14.5" fill="#ffffff" stroke="#0f172a" strokeWidth="2.4" />
              <polygon points="48,26 54,31 52,39 44,39 42,31" fill="#0f172a" />
              <path
                d="M48 26 L48 20 M54 31 L61 29 M52 39 L56 46 M44 39 L40 46 M42 31 L35 29"
                stroke="#0f172a"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          ) : (
            <svg
              viewBox="0 0 96 68"
              className="w-20 h-14 overflow-visible drop-shadow-[0_4px_12px_rgba(244,63,94,0.35)]"
            >
              {/* Subtle goal net mesh */}
              <path
                d="M18 16 L78 16 M18 28 L78 28 M18 40 L78 40 M30 12 L30 56 M42 12 L42 56 M54 12 L54 56 M66 12 L66 56"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="1.2"
              />
              {/* Mini goal frame */}
              <path
                d="M14 56 L14 12 L82 12 L82 56"
                fill="none"
                stroke="#f8fafc"
                strokeWidth="3.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Red X / cross drawing over goal frame */}
              <line
                x1="34"
                y1="20"
                x2="62"
                y2="48"
                stroke="#f43f5e"
                strokeWidth="6"
                strokeLinecap="round"
                className="animate-shot-cross-draw motion-reduce:animate-none"
              />
              <line
                x1="62"
                y1="20"
                x2="34"
                y2="48"
                stroke="#f43f5e"
                strokeWidth="6"
                strokeLinecap="round"
                className="animate-shot-cross-draw motion-reduce:animate-none"
                style={{ animationDelay: "140ms" }}
              />
            </svg>
          )}

          <span
            className={cn(
              "text-sm font-black tracking-widest font-mono leading-none",
              isSaved ? "text-amber-300" : "text-rose-300"
            )}
          >
            {label}
          </span>
        </div>
      </div>
    </div>
  );
}
