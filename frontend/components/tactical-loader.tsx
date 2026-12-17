"use client";

import React, { useState, useEffect, memo } from "react";
import { Radio } from "lucide-react";
import { cn } from "@/lib/utils";
import { useBackendWarmingUp } from "@/lib/api";
import { LOADING_TIPS, pickNextLoadingTipIndex } from "@/lib/loading-tips";

export const COACHING_TIPS = LOADING_TIPS;

export function CloudWarmingPill({ className }: { className?: string }) {
  const isWarmingUp = useBackendWarmingUp();
  if (!isWarmingUp) return null;
  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-sm font-semibold shadow-md",
        className
      )}
    >
      <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
      <span>Cloud Engine Warming Up — Local Tactical Engine Active</span>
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
  label = "Computing Tactics...",
  mode = "overlay",
  className,
}: TacticalLoaderProps) {
  const [show, setShow] = useState(false);
  const [tipIndex, setTipIndex] = useState(() => pickNextLoadingTipIndex());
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

  // Pick a non-repeating tip on show and cycle smoothly every 3.2s if still visible
  useEffect(() => {
    if (!show) return;
    setTipIndex((prev) => pickNextLoadingTipIndex(prev));
    const interval = setInterval(() => {
      setTipIndex((prev) => pickNextLoadingTipIndex(prev));
    }, 3200);
    return () => clearInterval(interval);
  }, [show]);

  if (!show) return null;

  const currentTip = LOADING_TIPS[tipIndex] ?? LOADING_TIPS[0];
  const roundedProgress = Math.min(Math.round(progress), 100);

  if (mode === "inline") {
    return (
      <div
        className={cn(
          "w-full max-w-xl p-3 rounded-2xl bg-slate-950/90 border border-white/20 backdrop-blur-xl shadow-lg space-y-2 animate-modal-in",
          className
        )}
      >
        {isWarmingUp && (
          <div className="flex justify-center pb-1">
            <CloudWarmingPill />
          </div>
        )}
        <div className="flex items-center justify-between text-sm text-white font-bold px-1 gap-2">
          <span className="truncate">{currentTip}</span>
          <span className="font-mono text-amber-400 shrink-0 ml-2">{roundedProgress}%</span>
        </div>
        <div className="h-3 w-full rounded-badge bg-slate-900/90 border border-white/20 overflow-hidden p-0.5">
          <div
            className="h-full rounded-badge bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-300 transition-all duration-75 ease-[cubic-bezier(0.22,1,0.36,1)] shadow-[0_0_12px_rgba(251,191,36,0.6)]"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    );
  }

  // Fullscreen, Card and Overlay modes feature the golden progress bar & rotating grassroots tip
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "fixed inset-0 z-[100] flex flex-col items-center justify-center bg-slate-950/92 backdrop-blur-2xl px-6 select-none animate-backdrop-in",
        className
      )}
    >
      {/* Stadium Ambient Glow */}
      <div className="absolute inset-0 bg-radial-gradient from-amber-500/10 via-transparent to-transparent pointer-events-none" />

      <div className="relative z-10 max-w-3xl w-full flex flex-col items-center text-center space-y-6">
        {/* Subtle warming pill if cloud backend is waking up */}
        {isWarmingUp && (
          <div className="animate-modal-in">
            <CloudWarmingPill />
          </div>
        )}

        {/* Subtle glowing pill label */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-400/30 text-amber-300 text-sm font-semibold tracking-wide uppercase">
          <Radio className="w-4 h-4 text-amber-400" />
          <span>{label}</span>
        </div>

        {/* Rotating tactical advice tip */}
        <div className="min-h-[64px] flex items-center justify-center px-4">
          <p
            key={tipIndex}
            data-testid="loading-tip-text"
            className="text-xl sm:text-2xl md:text-3xl font-bold text-white tracking-tight leading-snug drop-shadow-[0_4px_16px_rgba(0,0,0,0.8)] animate-modal-in"
          >
            {currentTip}
          </p>
        </div>

        {/* Horizontal Golden Yellow Progress Bar */}
        <div className="w-full max-w-2xl space-y-2">
          <div className="h-5 md:h-6 w-full rounded-badge bg-slate-900/90 border border-white/20 p-1 overflow-hidden shadow-[inset_0_2px_4px_rgba(0,0,0,0.6)]">
            <div
              className="h-full rounded-badge bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-300 transition-all duration-75 ease-[cubic-bezier(0.22,1,0.36,1)] shadow-[0_0_20px_rgba(251,191,36,0.7)]"
              style={{ width: `${progress}%` }}
            />
          </div>

          {/* Progress Percent & Engine Status */}
          <div className="flex items-center justify-between text-sm text-slate-300 font-mono px-2">
            <span>Relate 14D Cosine &amp; Markov Pitch Engine</span>
            <span className="font-bold text-amber-400 text-base">{roundedProgress}%</span>
          </div>
        </div>
      </div>
    </div>
  );
});
