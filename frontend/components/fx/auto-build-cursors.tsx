"use client";

import React, { useEffect } from "react";
import { prefersReducedMotion, usePrefersReducedMotion } from "./reduced-motion";
import "./fx.css";

export interface AutoBuildCursorTarget {
  key: string;
  targetX: number;
  targetY: number;
  fromDx: number;
  fromDy: number;
  label: string;
  delayMs: number;
}

const DEFAULT_LABELS = ["GK", "DEF", "MID", "FWD", "SUB"];

function pickEvenly<T>(items: T[], count: number): T[] {
  if (items.length <= count) return items;
  const out: T[] = [];
  for (let i = 0; i < count; i++) {
    const idx = Math.floor((i * (items.length - 1)) / Math.max(1, count - 1));
    out.push(items[idx]);
  }
  return out;
}

export function captureAutoBuildTargets(slotIds: string[]): AutoBuildCursorTarget[] {
  if (typeof document === "undefined" || typeof window === "undefined" || prefersReducedMotion()) {
    return [];
  }

  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 720;
  const chosenIds = pickEvenly(slotIds, 5);
  const targets: AutoBuildCursorTarget[] = [];

  chosenIds.forEach((slotId, idx) => {
    const el = document.querySelector(`[data-testid="pitch-slot-${slotId}"]`);
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const targetX = Math.round(rect.left + rect.width / 2);
    const targetY = Math.round(rect.top + rect.height / 2);

    // Originate from screen edges (left, right, top, bottom)
    const edge = idx % 4;
    let startX = targetX;
    let startY = targetY;
    if (edge === 0) {
      startX = -32;
      startY = Math.round(vh * 0.25 + (idx * 60) % (vh * 0.5));
    } else if (edge === 1) {
      startX = vw + 32;
      startY = Math.round(vh * 0.2 + (idx * 70) % (vh * 0.5));
    } else if (edge === 2) {
      startX = Math.round(vw * 0.2 + (idx * 90) % (vw * 0.6));
      startY = -32;
    } else {
      startX = Math.round(vw * 0.25 + (idx * 80) % (vw * 0.5));
      startY = vh + 32;
    }

    targets.push({
      key: `${slotId}-${idx}`,
      targetX,
      targetY,
      fromDx: startX - targetX,
      fromDy: startY - targetY,
      label: DEFAULT_LABELS[idx % DEFAULT_LABELS.length],
      delayMs: idx * 35,
    });
  });

  // If fewer than 3 pitch targets (e.g. only 1-2 empty slots), also target bench if present
  if (targets.length > 0 && targets.length < 3) {
    const benchEl = document.querySelector('[data-drop-bench="true"]');
    if (benchEl) {
      const rect = benchEl.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const targetX = Math.round(rect.left + rect.width * 0.5);
        const targetY = Math.round(rect.top + rect.height * 0.5);
        targets.push({
          key: `bench-${targets.length}`,
          targetX,
          targetY,
          fromDx: vw + 32 - targetX,
          fromDy: 0,
          label: "SUB",
          delayMs: targets.length * 35,
        });
      }
    }
  }

  return targets.slice(0, 5);
}

interface AutoBuildCursorsProps {
  targets: AutoBuildCursorTarget[];
  onDone: () => void;
}

export function AutoBuildCursors({ targets, onDone }: AutoBuildCursorsProps) {
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (targets.length === 0) return;
    const timer = window.setTimeout(onDone, reducedMotion ? 0 : 1220);
    return () => window.clearTimeout(timer);
  }, [targets, onDone, reducedMotion]);

  if (targets.length === 0 || reducedMotion) return null;

  return (
    <div
      aria-hidden="true"
      data-testid="auto-build-overlay"
      className="fixed inset-0 pointer-events-none z-40 overflow-hidden"
    >
      {targets.map((t) => (
        <div
          key={t.key}
          className="fx-auto-build-cursor fixed flex items-center gap-1 select-none pointer-events-none"
          style={
            {
              left: `${t.targetX}px`,
              top: `${t.targetY}px`,
              animationDelay: `${t.delayMs}ms`,
              "--fx-from-x": `${t.fromDx}px`,
              "--fx-from-y": `${t.fromDy}px`,
            } as React.CSSProperties
          }
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            className="drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)] shrink-0"
          >
            <path
              d="M2 1.5L13.5 7.5L8.2 9.2L6.2 14.5L2 1.5Z"
              fill="#34d399"
              stroke="#020617"
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
          </svg>
          <span className="px-2 py-0.5 rounded-full bg-slate-950/90 border border-emerald-400/70 text-[12px] font-mono font-bold text-emerald-300 shadow-lg whitespace-nowrap">
            {t.label}
          </span>
        </div>
      ))}
    </div>
  );
}
