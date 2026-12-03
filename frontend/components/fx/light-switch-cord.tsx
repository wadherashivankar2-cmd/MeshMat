"use client";

import React, { useEffect, useRef, useState } from "react";
import { readV2Store, setStoredTheme } from "@/lib/v2-store";
import { usePrefersReducedMotion } from "@/components/fx/reduced-motion";
import { cn } from "@/lib/utils";

type Mode = "dark" | "light";

function readDocumentTheme(): Mode {
  if (typeof document !== "undefined") {
    const attr = document.documentElement.getAttribute("data-theme");
    if (attr === "light") return "light";
    if (attr === "dark" || attr === "vibrant") return "dark";
  }
  const v2 = readV2Store();
  const saved = v2.theme || (typeof localStorage !== "undefined" ? localStorage.getItem("meshmat_theme") : null);
  return saved === "light" ? "light" : "dark";
}

function applyTheme(next: Mode) {
  setStoredTheme(next);
  try {
    localStorage.setItem("meshmat_theme", next);
  } catch {
    // Ignore storage errors
  }
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-theme", next);
  }
}

export function LightSwitchCord({ className }: { className?: string }) {
  const reducedMotion = usePrefersReducedMotion();
  const [mode, setMode] = useState<Mode>("dark");
  const [pullY, setPullY] = useState(0);
  const [dragging, setDragging] = useState(false);

  const startYRef = useRef<number | null>(null);
  const pullYRef = useRef(0);
  const didDragRef = useRef(false);
  const springTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setMode(readDocumentTheme());
    if (typeof document === "undefined" || typeof MutationObserver === "undefined") return;
    const observer = new MutationObserver(() => {
      setMode(readDocumentTheme());
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => {
      observer.disconnect();
      if (springTimerRef.current) clearTimeout(springTimerRef.current);
    };
  }, []);

  const toggleTheme = () => {
    const current = readDocumentTheme();
    const next: Mode = current === "light" ? "dark" : "light";
    applyTheme(next);
    setMode(next);
  };

  const triggerSpringPull = () => {
    if (reducedMotion) return;
    if (springTimerRef.current) clearTimeout(springTimerRef.current);
    setPullY(14);
    springTimerRef.current = setTimeout(() => {
      setPullY(0);
    }, 110);
  };

  const handleClick = () => {
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }
    triggerSpringPull();
    toggleTheme();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    startYRef.current = e.clientY;
    pullYRef.current = 0;
    didDragRef.current = false;
    setDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (startYRef.current === null) return;
    const delta = Math.max(0, Math.min(26, e.clientY - startYRef.current));
    if (delta > 5) {
      didDragRef.current = true;
    }
    const nextPull = reducedMotion ? 0 : delta;
    pullYRef.current = delta;
    setPullY(nextPull);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (startYRef.current === null) return;
    const pulled = pullYRef.current;
    startYRef.current = null;
    pullYRef.current = 0;
    setDragging(false);
    setPullY(0);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    if (pulled >= 10) {
      didDragRef.current = true;
      toggleTheme();
    }
  };

  const isLight = mode === "light";
  const cordEndY = 22 + pullY;
  const handleCy = 29 + pullY;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isLight}
      aria-label="Toggle dark/light mode"
      data-testid="light-switch-cord"
      title={isLight ? "Pull cord for dark mode" : "Pull cord for light mode"}
      onClick={handleClick}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      className={cn(
        "relative inline-flex items-start justify-center min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl border border-white/10 bg-surface-2/80 hover:bg-surface-hover transition-colors cursor-grab active:cursor-grabbing select-none shrink-0 touch-none overflow-visible focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
        className
      )}
    >
      <svg
        width="28"
        height="44"
        viewBox="0 0 28 44"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="overflow-visible pointer-events-none"
        aria-hidden="true"
      >
        {/* Top ceiling/header anchor */}
        <rect
          x="10"
          y="0"
          width="8"
          height="4"
          rx="1.5"
          fill={isLight ? "#64748B" : "#94A3B8"}
        />
        {/* Pull cord */}
        <line
          x1="14"
          y1="4"
          x2="14"
          y2={cordEndY}
          stroke={isLight ? "#475569" : "#CBD5E1"}
          strokeWidth="2"
          strokeLinecap="round"
          style={{
            transition: dragging || reducedMotion
              ? "none"
              : "all 320ms cubic-bezier(0.34, 1.56, 0.64, 1)",
          }}
        />
        {/* Cord handle / bulb */}
        <g
          style={{
            transform: `translateY(${pullY}px)`,
            transition: dragging || reducedMotion
              ? "none"
              : "transform 320ms cubic-bezier(0.34, 1.56, 0.64, 1)",
          }}
        >
          <circle
            cx="14"
            cy={29}
            r="6.5"
            fill={isLight ? "#FBBF24" : "#10B981"}
            stroke={isLight ? "#B45309" : "#065F46"}
            strokeWidth="1.75"
          />
          <circle
            cx="12.2"
            cy={27.2}
            r="1.8"
            fill={isLight ? "#FEF3C7" : "#A7F3D0"}
            opacity="0.85"
          />
        </g>
        {/* Invisible bounding extender for SVG accessibility */}
        <circle cx="14" cy={handleCy} r="1" fill="transparent" />
      </svg>
    </button>
  );
}
