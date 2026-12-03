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
 * Returns true for ~1.2s once per browser session on /squad (never on /simulate?demo=1
 * and never under prefers-reduced-motion: reduce). Does not block LCP or interaction.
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

    let alreadySeen = false;
    try {
      alreadySeen = window.sessionStorage.getItem(FX_STRINGS.blueprintReveal.sessionKey) === "1";
      if (!alreadySeen) {
        window.sessionStorage.setItem(FX_STRINGS.blueprintReveal.sessionKey, "1");
      }
    } catch {
      // sessionStorage unavailable (private browsing / restricted); skip reveal safely
      return;
    }

    if (alreadySeen) return;

    setActive(true);
    const timer = window.setTimeout(() => {
      setActive(false);
    }, 1220);

    return () => window.clearTimeout(timer);
  }, []);

  return active;
}
