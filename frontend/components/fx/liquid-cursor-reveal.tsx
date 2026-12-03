"use client";

import React, { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "./reduced-motion";
import "./fx.css";

function isFinePointerDevice(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return (
    window.matchMedia("(hover: hover)").matches &&
    window.matchMedia("(pointer: fine)").matches
  );
}

/**
 * Home hero-only soft circular mask that follows fine pointers (hover: hover)
 * using a passive pointermove listener throttled via requestAnimationFrame.
 * Not mounted on touch devices or when prefers-reduced-motion is reduced.
 */
export function LiquidCursorReveal() {
  const [enabled, setEnabled] = useState(false);
  const layerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }

    const mqHover = window.matchMedia("(hover: hover)");
    const mqFine = window.matchMedia("(pointer: fine)");
    const mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    const sync = () => {
      setEnabled(!prefersReducedMotion() && isFinePointerDevice());
    };

    sync();

    mqHover.addEventListener?.("change", sync);
    mqFine.addEventListener?.("change", sync);
    mqReduce.addEventListener?.("change", sync);

    return () => {
      mqHover.removeEventListener?.("change", sync);
      mqFine.removeEventListener?.("change", sync);
      mqReduce.removeEventListener?.("change", sync);
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const layer = layerRef.current;
    const host = layer?.parentElement;
    if (!layer || !host) return;

    let rafId: number | null = null;
    let latestX = 0;
    let latestY = 0;

    const applyPosition = () => {
      rafId = null;
      layer.style.setProperty("--fx-mx", `${latestX}px`);
      layer.style.setProperty("--fx-my", `${latestY}px`);
      layer.style.opacity = "1";
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") {
        return;
      }
      const rect = host.getBoundingClientRect();
      latestX = e.clientX - rect.left;
      latestY = e.clientY - rect.top;
      if (rafId === null) {
        rafId = window.requestAnimationFrame(applyPosition);
      }
    };

    const onPointerLeave = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      layer.style.opacity = "0";
    };

    host.addEventListener("pointermove", onPointerMove, { passive: true });
    host.addEventListener("pointerleave", onPointerLeave, { passive: true });

    return () => {
      host.removeEventListener("pointermove", onPointerMove);
      host.removeEventListener("pointerleave", onPointerLeave);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      ref={layerRef}
      data-testid="liquid-cursor-reveal"
      aria-hidden="true"
      className="fx-liquid-reveal pointer-events-none absolute inset-0 z-[15] overflow-hidden"
    />
  );
}
