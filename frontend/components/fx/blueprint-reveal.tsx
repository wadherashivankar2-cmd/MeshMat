"use client";

import { useEffect, useState } from "react";
import { FX_STRINGS } from "./strings";
import { prefersReducedMotion } from "./reduced-motion";
import "./fx.css";

/**
 * Clears the session flag so the blueprint reveal plays on the next /squad visit
 * (used when launching Demo XI or creating/joining a team).
 */
export function triggerBlueprintReveal(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(FX_STRINGS.blueprintReveal.sessionKey);
  } catch {
    // ignore
  }
}

/**
 * Returns true for ~1.2s on every /squad entry or full page load (never on
 * /simulate?demo=1 and never under prefers-reduced-motion: reduce).
 */
export function useBlueprintReveal(): boolean {
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (prefersReducedMotion()) return;

    const { pathname, search } = window.location;
    if (pathname.startsWith("/simulate") && new URLSearchParams(search).get("demo") === "1") {
      return;
    }

    setActive(true);
    const timer = window.setTimeout(() => {
      setActive(false);
    }, 1220);

    return () => window.clearTimeout(timer);
  }, []);

  return active;
}
