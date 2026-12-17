"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface HoldToConfirmButtonProps {
  label: string;
  holdingLabel?: string;
  confirmedLabel?: string;
  durationMs?: number;
  onConfirm: () => void;
  className?: string;
  disabled?: boolean;
  icon?: React.ReactNode;
  title?: string;
  "data-testid"?: string;
  "aria-label"?: string;
}

export function HoldToConfirmButton({
  label,
  holdingLabel = "Keep holding...",
  confirmedLabel = "Confirmed",
  durationMs = 2500,
  onConfirm,
  className = "",
  disabled = false,
  icon,
  title,
  "data-testid": testId,
  "aria-label": ariaLabel,
}: HoldToConfirmButtonProps) {
  const [holding, setHolding] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [progress, setProgress] = useState(0);
  const rafRef = useRef<number | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);
  const doneRef = useRef(false);

  const cancelHold = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setHolding(false);
    setProgress(0);
    doneRef.current = false;
  }, []);

  const startHold = useCallback(() => {
    if (disabled || doneRef.current) return;
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    cancelHold();
    setHolding(true);
    setConfirmed(false);
    startRef.current = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startRef.current;
      const pct = Math.min(100, (elapsed / durationMs) * 100);
      setProgress(pct);
      if (elapsed >= durationMs) {
        doneRef.current = true;
        setHolding(false);
        setConfirmed(true);
        onConfirm();
        resetTimerRef.current = window.setTimeout(() => {
          setProgress(0);
          setConfirmed(false);
          doneRef.current = false;
          resetTimerRef.current = null;
        }, 250);
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [cancelHold, disabled, durationMs, onConfirm]);

  useEffect(() => {
    return () => {
      cancelHold();
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, [cancelHold]);

  const activeText = confirmed ? confirmedLabel : holding ? holdingLabel : label;

  return (
    <button
      type="button"
      data-testid={testId}
      aria-label={ariaLabel ?? label}
      title={title}
      disabled={disabled}
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        startHold();
      }}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          startHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") {
          cancelHold();
        }
      }}
      className={cn(
        "relative overflow-hidden min-h-[44px] min-w-[44px] px-4 rounded-control border border-red-500/60 bg-surface-2 text-sm font-semibold text-foreground select-none touch-manipulation transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed",
        className
      )}
    >
      <span className="relative z-0 inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
        {icon}
        <span>{activeText}</span>
      </span>

      <span
        aria-hidden="true"
        style={{
          clipPath: `inset(0 ${Math.max(0, 100 - progress)}% 0 0)`,
          transition: holding ? "none" : "clip-path 160ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
        className="pointer-events-none absolute inset-0 z-10 bg-red-600 text-white inline-flex items-center justify-center gap-1.5 px-4 whitespace-nowrap"
      >
        {icon}
        <span>{activeText}</span>
      </span>
    </button>
  );
}
