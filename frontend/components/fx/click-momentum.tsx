"use client";

import React, { useEffect, useRef } from "react";
import { prefersReducedMotion, usePrefersReducedMotion } from "./reduced-motion";
import "./fx.css";

function triggerImpulse(el: HTMLElement | null) {
  if (!el || prefersReducedMotion()) return;
  el.classList.remove("fx-click-momentum-active");
  window.requestAnimationFrame(() => {
    el.classList.add("fx-click-momentum-active");
  });
}

export function useClickMomentum() {
  const reducedMotion = usePrefersReducedMotion();
  const ref = useRef<HTMLDivElement>(null);

  const onClickCapture = () => {
    if (reducedMotion) return;
    triggerImpulse(ref.current);
  };

  const onAnimationEnd = () => {
    ref.current?.classList.remove("fx-click-momentum-active");
  };

  return { ref, onClickCapture, onAnimationEnd };
}

export function ClickMomentum({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const { ref, onClickCapture, onAnimationEnd } = useClickMomentum();

  return (
    <div
      ref={ref}
      onClickCapture={onClickCapture}
      onAnimationEnd={onAnimationEnd}
      className={className}
    >
      {children}
    </div>
  );
}

/**
 * Attaches click momentum to bench cards inside [data-drop-bench="true"] without
 * touching TacticalPitch or pitch tokens / draggable pitch elements.
 */
export function BenchClickMomentum() {
  useEffect(() => {
    if (typeof document === "undefined") return;

    const handleClick = (e: MouseEvent) => {
      if (prefersReducedMotion()) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-testid^="pitch-slot-"]')) return;
      const card = target.closest('[data-drop-bench="true"] [role="button"]') as HTMLElement | null;
      if (!card) return;
      triggerImpulse(card);
    };

    const handleAnimEnd = (e: AnimationEvent) => {
      if (e.animationName !== "fx-click-momentum") return;
      (e.target as HTMLElement | null)?.classList.remove("fx-click-momentum-active");
    };

    document.addEventListener("click", handleClick, { passive: true });
    document.addEventListener("animationend", handleAnimEnd, { passive: true });
    return () => {
      document.removeEventListener("click", handleClick);
      document.removeEventListener("animationend", handleAnimEnd);
    };
  }, []);

  return null;
}
