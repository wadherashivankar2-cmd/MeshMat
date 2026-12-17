"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

const KICK_EVENT = "meshmat:kick-transition";
const KICK_DURATION_MS = 850;
const REVEAL_DURATION_MS = 300;

interface KickEventDetail {
  targetPath: string;
  startX: number;
  startY: number;
}

function prefersReducedMotionNow(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Triggers the rapid football kick-toward-user transition and navigates to targetPath.
 * Falls back cleanly to direct navigation when reduced-motion is active or outside browser.
 */
export function triggerKickTransition(
  targetPath = "/squad",
  fallbackNavigate?: (path: string) => void
): void {
  if (typeof window === "undefined") {
    fallbackNavigate?.(targetPath);
    return;
  }

  if (prefersReducedMotionNow()) {
    if (fallbackNavigate) {
      fallbackNavigate(targetPath);
    } else {
      window.location.assign(targetPath);
    }
    return;
  }

  let startX = 0;
  let startY = -Math.round(window.innerHeight * 0.32);
  const logoEl = document.querySelector<HTMLElement>('[data-testid="meshmat-brand-logo"]');
  if (logoEl) {
    const rect = logoEl.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      startX = Math.round(rect.left + rect.width / 2 - window.innerWidth / 2);
      startY = Math.round(rect.top + rect.height / 2 - window.innerHeight / 2);
    }
  }

  window.dispatchEvent(
    new CustomEvent<KickEventDetail>(KICK_EVENT, {
      detail: { targetPath, startX, startY },
    })
  );
}

type KickPhase = "idle" | "kicking" | "navigating" | "revealing";

export function FootballKickTransition() {
  const router = useRouter();
  const pathname = usePathname();
  const [phase, setPhase] = useState<KickPhase>("idle");
  const [origin, setOrigin] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isLight, setIsLight] = useState(false);

  const targetPathRef = useRef<string>("/squad");
  const kickTimerRef = useRef<number | null>(null);
  const safetyTimerRef = useRef<number | null>(null);
  const revealTimerRef = useRef<number | null>(null);

  const clearAllTimers = useCallback(() => {
    if (kickTimerRef.current !== null) {
      window.clearTimeout(kickTimerRef.current);
      kickTimerRef.current = null;
    }
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
  }, []);

  const beginReveal = useCallback(() => {
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    setPhase("revealing");
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current);
    }
    revealTimerRef.current = window.setTimeout(() => {
      setPhase("idle");
      revealTimerRef.current = null;
    }, REVEAL_DURATION_MS);
  }, []);

  useEffect(() => {
    const onKick = (ev: Event) => {
      const detail = (ev as CustomEvent<KickEventDetail>).detail;
      const targetPath = detail?.targetPath || "/squad";

      if (prefersReducedMotionNow()) {
        router.push(targetPath);
        return;
      }

      clearAllTimers();
      targetPathRef.current = targetPath;
      setOrigin({ x: detail?.startX ?? 0, y: detail?.startY ?? 0 });
      setIsLight(document.documentElement.getAttribute("data-theme") === "light");
      setPhase("kicking");

      kickTimerRef.current = window.setTimeout(() => {
        kickTimerRef.current = null;
        setPhase("navigating");
        router.push(targetPath);
        // Safety fallback so blind always reveals even if already on target route
        safetyTimerRef.current = window.setTimeout(() => {
          beginReveal();
        }, 350);
      }, KICK_DURATION_MS);
    };

    window.addEventListener(KICK_EVENT, onKick);
    return () => {
      window.removeEventListener(KICK_EVENT, onKick);
      clearAllTimers();
    };
  }, [router, clearAllTimers, beginReveal]);

  useEffect(() => {
    if (phase !== "navigating") return;
    if (pathname.startsWith(targetPathRef.current)) {
      const raf = requestAnimationFrame(() => beginReveal());
      return () => cancelAnimationFrame(raf);
    }
  }, [phase, pathname, beginReveal]);

  if (phase === "idle") return null;

  const blindBgClass = isLight ? "bg-white" : "bg-[#050505]";

  return (
    <div
      data-testid="football-kick-transition"
      aria-hidden="true"
      className={`fixed inset-0 z-[120] overflow-hidden ${
        phase === "revealing" ? "pointer-events-none" : ""
      }`}
    >
      {/* Impact blind & clean reveal */}
      <div
        className={`absolute inset-0 ${blindBgClass} ${
          phase === "kicking"
            ? "animate-kick-flash"
            : phase === "revealing"
              ? "animate-kick-reveal"
              : "opacity-100"
        }`}
      />

      {/* Rapidly approaching spinning SVG football */}
      {phase === "kicking" && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div
            className="w-24 h-24 animate-ball-kick will-change-transform"
            style={
              {
                "--kick-start-x": `${origin.x}px`,
                "--kick-start-y": `${origin.y}px`,
              } as React.CSSProperties
            }
          >
            <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_14px_28px_rgba(0,0,0,0.45)]">
              <defs>
                <radialGradient id="kick-ball-grad" cx="35%" cy="30%" r="70%">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="68%" stopColor="#e2e8f0" />
                  <stop offset="100%" stopColor="#64748b" />
                </radialGradient>
              </defs>
              <circle cx="50" cy="50" r="46" fill="url(#kick-ball-grad)" stroke="#0f172a" strokeWidth="3" />
              {/* Center pentagon */}
              <polygon
                points="50,33 66,44 60,63 40,63 34,44"
                fill="#0f172a"
                stroke="#0f172a"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              {/* Outer seam spokes & edge panels */}
              <path
                d="M50 33 L50 12 M66 44 L86 38 M60 63 L74 82 M40 63 L26 82 M34 44 L14 38"
                stroke="#0f172a"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <polygon points="50,4 62,14 50,18 38,14" fill="#0f172a" />
              <polygon points="94,35 86,50 78,38 86,26" fill="#0f172a" />
              <polygon points="82,86 68,88 68,76 80,74" fill="#0f172a" />
              <polygon points="18,86 32,88 32,76 20,74" fill="#0f172a" />
              <polygon points="6,35 14,50 22,38 14,26" fill="#0f172a" />
            </svg>
          </div>
        </div>
      )}
    </div>
  );
}
