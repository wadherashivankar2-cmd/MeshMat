"use client";

import React, { useState, useEffect, memo } from "react";
import { Sparkles, Loader2, Compass } from "lucide-react";
import { cn } from "@/lib/utils";

export const COACHING_TIPS = [
  "TIP: Against a 5-4-1 low block, circulate across two lanes within 4 seconds to isolate the weak-side fullback.",
  "TIP: On throw-ins, always offer a back-shoulder bounce angle to escape touchline pressing.",
  "TIP: Place an opposite-footed runner beside the free-kick taker to freeze the goalkeeper's initial step.",
  "TIP: When counter-pressing in transition, cut the backwards passing lane first before closing down the ball carrier.",
  "TIP: In possession, create central 3v2 diamond overloads to open vacated half-space sprint channels.",
  "TIP: Wide free-kicks: delivery trajectory must dip between the 6-yard box and the opponent penalty spot.",
  "TIP: Third-man runs behind a compressed midfield bank are 4x harder for defenders to track.",
  "TIP: Defensive throw-in exit: use the goalkeeper as an un-pressable reset wall rather than risking touchline congestion.",
];

interface TacticalLoaderProps {
  isLoading: boolean;
  delayMs?: number;
  label?: string;
  mode?: "overlay" | "inline" | "card";
  className?: string;
}

export const TacticalLoader = memo(function TacticalLoader({
  isLoading,
  delayMs = 150,
  label = "Computing Tactical Graph...",
  mode = "overlay",
  className,
}: TacticalLoaderProps) {
  const [show, setShow] = useState(false);
  const [tipIndex, setTipIndex] = useState(0);

  // 150ms debounce so instantaneous cached actions do not flash
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isLoading) {
      timer = setTimeout(() => setShow(true), delayMs);
    } else {
      setShow(false);
    }
    return () => clearTimeout(timer);
  }, [isLoading, delayMs]);

  // Rotate coaching tip every 2.5s
  useEffect(() => {
    if (!show) return;
    const interval = setInterval(() => {
      setTipIndex((prev) => (prev + 1) % COACHING_TIPS.length);
    }, 2500);
    return () => clearInterval(interval);
  }, [show]);

  if (!show) return null;

  const currentTip = COACHING_TIPS[tipIndex];

  if (mode === "inline") {
    return (
      <div
        className={cn(
          "flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-surface-2/90 border border-primary/30 backdrop-blur-md animate-in fade-in duration-200",
          className
        )}
      >
        <Loader2 className="w-4 h-4 text-primary animate-spin shrink-0" />
        <span className="text-xs font-semibold text-foreground/90 truncate">{label}</span>
        <span className="text-[11px] text-muted italic hidden sm:inline truncate max-w-[320px]">
          — {currentTip}
        </span>
      </div>
    );
  }

  if (mode === "card") {
    return (
      <div
        className={cn(
          "w-full p-6 rounded-2xl bg-surface-2/80 border border-primary/30 backdrop-blur-xl shadow-2xl flex flex-col items-center justify-center text-center gap-3 animate-in fade-in zoom-in-95 duration-200",
          className
        )}
      >
        <div className="relative flex items-center justify-center">
          <div className="w-12 h-12 rounded-full border-2 border-primary/20 border-t-primary animate-spin" />
          <Compass className="w-5 h-5 text-primary absolute animate-pulse" />
        </div>
        <p className="text-sm font-bold text-foreground">{label}</p>
        <div className="px-4 py-2 rounded-xl bg-surface border border-white/10 max-w-md">
          <p className="text-xs font-mono font-medium text-emerald-400 leading-relaxed transition-all duration-300">
            {currentTip}
          </p>
        </div>
      </div>
    );
  }

  // Default: Overlay mode
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-md px-4 animate-in fade-in duration-200",
        className
      )}
    >
      <div className="max-w-lg w-full p-6 rounded-3xl bg-surface border border-primary/40 shadow-[0_20px_60px_-15px_rgba(16,185,129,0.3)] flex flex-col items-center text-center gap-4">
        {/* Animated Radar Pulse */}
        <div className="relative flex items-center justify-center w-16 h-16">
          <div className="absolute inset-0 rounded-full bg-primary/20 animate-ping opacity-75" />
          <div className="w-14 h-14 rounded-full border-2 border-dashed border-primary/60 animate-spin" />
          <Sparkles className="w-6 h-6 text-primary absolute" />
        </div>

        <div className="space-y-1">
          <h4 className="text-base font-extrabold text-foreground tracking-tight flex items-center justify-center gap-2">
            <span>{label}</span>
          </h4>
          <p className="text-xs text-muted">Running Relate 14D Cosine & Markov Pitch Engine</p>
        </div>

        {/* Rotating Football Coaching Tip */}
        <div className="w-full p-3.5 rounded-2xl bg-surface-2/90 border border-white/10 text-left transition-all duration-300">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-primary text-slate-950">
              TACTICAL TIP
            </span>
            <span className="text-[10px] text-muted font-mono">Real-Time Insight</span>
          </div>
          <p className="text-xs font-medium text-foreground/90 leading-relaxed min-h-[38px] flex items-center">
            {currentTip}
          </p>
        </div>
      </div>
    </div>
  );
});
