"use client";

import React, { useState, useEffect, memo } from "react";
import { Sparkles, Radio } from "lucide-react";
import { cn } from "@/lib/utils";
import { useBackendWarmingUp } from "@/lib/api";

export const COACHING_TIPS = [
  "TIP: Switch across two zones to break low blocks.",
  "TIP: Counter-press immediately within 6 seconds of losing possession.",
  "TIP: Provide two passing angles on every ball receipt.",
  "TIP: Overload half-spaces to isolate the opponent fullback.",
  "TIP: Third-man runs behind compressed midfields unlock goal channels.",
  "TIP: Use the goalkeeper as an un-pressable reset wall.",
  "TIP: Cut the backward passing lane first when counter-pressing.",
  "TIP: Invert fullbacks to form central midfield passing diamonds.",
  "TIP: Press on touchline traps when fullbacks receive back-to-goal.",
  "TIP: Deliver wide set-pieces between 6-yard box and penalty spot.",
];

export function CloudWarmingPill({ className }: { className?: string }) {
  const isWarmingUp = useBackendWarmingUp();
  if (!isWarmingUp) return null;
  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-xs font-semibold shadow-md animate-pulse",
        className
      )}
    >
      <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping shrink-0" />
      <span>Cloud Engine Warming Up • Local Tactical Engine Active</span>
    </div>
  );
}

interface TacticalLoaderProps {
  isLoading: boolean;
  delayMs?: number;
  label?: string;
  mode?: "overlay" | "inline" | "card" | "fullscreen";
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
  const [progress, setProgress] = useState(0);
  const isWarmingUp = useBackendWarmingUp();

  // Debounced show trigger
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isLoading) {
      if (delayMs === 0 || mode === "fullscreen") {
        setShow(true);
        setProgress(0);
      } else {
        timer = setTimeout(() => {
          setShow(true);
          setProgress(0);
        }, delayMs);
      }
    } else {
      setShow(false);
      setProgress(0);
    }
    return () => clearTimeout(timer);
  }, [isLoading, delayMs, mode]);

  // Smooth 0% to 100% progress animation over ~2.5s (2500ms)
  useEffect(() => {
    if (!show) {
      setProgress(0);
      return;
    }

    const duration = 2500;
    const intervalTime = 30;
    const steps = duration / intervalTime;
    const increment = 100 / steps;

    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          return 100;
        }
        return Math.min(prev + increment, 100);
      });
    }, intervalTime);

    return () => clearInterval(interval);
  }, [show]);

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
  const roundedProgress = Math.min(Math.round(progress), 100);

  if (mode === "inline") {
    return (
      <div
        className={cn(
          "w-full max-w-xl p-3 rounded-2xl bg-slate-950/90 border border-white/20 backdrop-blur-xl shadow-lg space-y-2 animate-in fade-in duration-200",
          className
        )}
      >
        {isWarmingUp && (
          <div className="flex justify-center pb-1">
            <CloudWarmingPill />
          </div>
        )}
        <div className="flex items-center justify-between text-xs text-white font-bold px-1">
          <span className="truncate">{currentTip}</span>
          <span className="font-mono text-amber-400 shrink-0 ml-2">{roundedProgress}%</span>
        </div>
        <div className="h-3 w-full rounded-full bg-slate-900/90 border border-white/20 overflow-hidden p-0.5">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-300 transition-all duration-75 shadow-[0_0_12px_rgba(251,191,36,0.6)]"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    );
  }

  // Fullscreen, Card and Overlay modes feature the huge golden progress bar & ultra-minimal TIP
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "fixed inset-0 z-[100] flex flex-col items-center justify-center bg-slate-950/92 backdrop-blur-2xl px-6 select-none animate-in fade-in duration-200",
        className
      )}
    >
      {/* Stadium Ambient Glow */}
      <div className="absolute inset-0 bg-radial-gradient from-amber-500/10 via-transparent to-transparent pointer-events-none" />

      <div className="relative z-10 max-w-3xl w-full flex flex-col items-center text-center space-y-6">
        {/* Subtle warming pill if cloud backend is waking up */}
        {isWarmingUp && (
          <div className="animate-in fade-in duration-300">
            <CloudWarmingPill />
          </div>
        )}

        {/* Subtle glowing pill label */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-400/30 text-amber-300 text-xs sm:text-sm font-semibold tracking-wide uppercase">
          <Sparkles className="w-4 h-4 text-amber-400 animate-pulse" />
          <span>{label}</span>
        </div>

        {/* Ultra-minimal TIP line (≤ 10 words, text-xl md:text-2xl font-bold text-white) */}
        <div className="min-h-[64px] flex items-center justify-center px-4">
          <p className="text-xl sm:text-2xl md:text-3xl font-bold text-white tracking-tight leading-snug drop-shadow-[0_4px_16px_rgba(0,0,0,0.8)] transition-all duration-300">
            {currentTip}
          </p>
        </div>

        {/* Huge Horizontal Golden Yellow Progress Bar */}
        <div className="w-full max-w-2xl space-y-2">
          <div className="h-5 md:h-6 w-full rounded-full bg-slate-900/90 border border-white/20 p-1 overflow-hidden shadow-[inset_0_2px_4px_rgba(0,0,0,0.6)]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-300 transition-all duration-75 ease-out shadow-[0_0_20px_rgba(251,191,36,0.7)]"
              style={{ width: `${progress}%` }}
            />
          </div>

          {/* Progress Percent & Engine Status */}
          <div className="flex items-center justify-between text-xs sm:text-sm text-slate-300 font-mono px-2">
            <span>Relate 14D Cosine & Markov Pitch Engine</span>
            <span className="font-bold text-amber-400 text-base">{roundedProgress}%</span>
          </div>
        </div>
      </div>
    </div>
  );
});
