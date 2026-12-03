"use client";

import React, { useEffect } from "react";
import { prefersReducedMotion, usePrefersReducedMotion } from "./reduced-motion";
import "./fx.css";

export interface GravityCloneItem {
  key: string;
  x: number;
  y: number;
  width: number;
  height: number;
  initials: string;
  number: number;
  dx: number;
  dy: number;
  rot: number;
  delayMs: number;
}

export function capturePitchTokenClones(
  pitchAssignments: Record<string, { id: string; name: string; number: number }>
): GravityCloneItem[] {
  if (typeof document === "undefined" || prefersReducedMotion()) {
    return [];
  }

  const items: GravityCloneItem[] = [];
  const entries = Object.entries(pitchAssignments);
  entries.forEach(([slotId, player], idx) => {
    const el = document.querySelector(`[data-testid="pitch-slot-${slotId}"]`);
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const initials = (player.name || "PL")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("");

    const tokenSize = Math.max(40, Math.min(56, rect.width));
    const dy = Math.max(120, window.innerHeight - rect.top - tokenSize);

    items.push({
      key: `${slotId}-${player.id}-${idx}`,
      x: rect.left,
      y: rect.top,
      width: rect.width,
      height: rect.height,
      initials: initials || "PL",
      number: player.number,
      dx: Math.round((Math.random() - 0.5) * 44),
      dy,
      rot: Math.round((Math.random() - 0.5) * 50),
      delayMs: (idx % 5) * 25,
    });
  });

  return items;
}

interface GravityOverlayProps {
  items: GravityCloneItem[];
  onDone: () => void;
}

export function GravityOverlay({ items, onDone }: GravityOverlayProps) {
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (items.length === 0) return;
    const timer = window.setTimeout(onDone, reducedMotion ? 0 : 1250);
    return () => window.clearTimeout(timer);
  }, [items, onDone, reducedMotion]);

  if (items.length === 0 || reducedMotion) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-40 overflow-hidden"
    >
      {items.map((item) => (
        <div
          key={item.key}
          className="fx-gravity-token fixed rounded-full border-2 border-emerald-300/80 bg-slate-900/90 text-white shadow-xl flex flex-col items-center justify-center font-mono font-black select-none"
          style={
            {
              left: `${item.x}px`,
              top: `${item.y}px`,
              width: `${Math.max(40, Math.min(56, item.width))}px`,
              height: `${Math.max(40, Math.min(56, item.width))}px`,
              animationDelay: `${item.delayMs}ms`,
              "--fx-dx": `${item.dx}px`,
              "--fx-dy": `${item.dy}px`,
              "--fx-rot": `${item.rot}deg`,
            } as React.CSSProperties
          }
        >
          <span className="text-xs leading-none">{item.initials}</span>
          <span className="text-xs text-amber-300 leading-none">
            #{item.number}
          </span>
        </div>
      ))}
    </div>
  );
}
