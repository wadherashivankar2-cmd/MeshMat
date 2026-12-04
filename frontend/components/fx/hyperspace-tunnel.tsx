"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { prefersReducedMotion } from "./reduced-motion";
import "./fx.css";

const TUNNEL_DURATION_MS = 600;

const STREAKS = Array.from({ length: 18 }, (_, i) => ({
  angle: i * 20,
  delayMs: (i % 4) * 20,
  accent: i % 3 === 0,
}));

function hasFxOverride(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return new URLSearchParams(window.location.search).get("fx") === "1";
  } catch {
    return false;
  }
}

function isDemoQueryActive(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return new URLSearchParams(window.location.search).get("demo") === "1";
  } catch {
    return false;
  }
}

function isAutomationActive(): boolean {
  if (typeof navigator === "undefined") return false;
  return navigator.webdriver === true;
}

/**
 * Full-screen cosmetic radial streak overlay on client-side route changes.
 * Never delays navigation; renders pointer-events:none, aria-hidden, below modals.
 */
export function HyperspaceTunnel() {
  const pathname = usePathname();
  const prevPathnameRef = useRef<string | null>(null);
  const fxSessionRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (hasFxOverride()) {
      fxSessionRef.current = true;
    }

    // Skip first load
    if (prevPathnameRef.current === null) {
      prevPathnameRef.current = pathname;
      return;
    }

    if (prevPathnameRef.current === pathname) {
      return;
    }
    prevPathnameRef.current = pathname;

    const currentFx = hasFxOverride();
    const demoActive = isDemoQueryActive();
    if (
      prefersReducedMotion() ||
      (demoActive && !currentFx) ||
      (isAutomationActive() && !currentFx && !fxSessionRef.current)
    ) {
      setActive(false);
      return;
    }

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }

    setActive(true);
    timerRef.current = window.setTimeout(() => {
      setActive(false);
      timerRef.current = null;
    }, TUNNEL_DURATION_MS);
  }, [pathname]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  if (!active) return null;

  return (
    <div
      data-testid="hyperspace-tunnel"
      aria-hidden="true"
      className="fx-hyperspace-overlay fixed inset-0 z-[45] pointer-events-none overflow-hidden"
    >
      <div className="fx-hyperspace-core" />
      {STREAKS.map((streak, idx) => (
        <span
          key={idx}
          className={
            streak.accent
              ? "fx-hyperspace-streak fx-hyperspace-streak-accent"
              : "fx-hyperspace-streak"
          }
          style={
            {
              "--fx-angle": `${streak.angle}deg`,
              animationDelay: `${streak.delayMs}ms`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
