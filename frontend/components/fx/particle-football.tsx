"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePrefersReducedMotion } from "./reduced-motion";

interface Particle {
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
}

const SIZE = 320;
const CENTER = SIZE / 2;
const RADIUS = 94;
const PARTICLE_COUNT = 120;

const COLORS = ["#ecfdf5", "#34d399", "#2dd4bf", "#38bdf8"];

function buildFootballParticles(): Particle[] {
  const particles: Particle[] = [];

  // 1. Center pentagon (15 particles)
  const pentR = 24;
  for (let i = 0; i < 5; i++) {
    const a1 = (i * 2 * Math.PI) / 5 - Math.PI / 2;
    const a2 = (((i + 1) % 5) * 2 * Math.PI) / 5 - Math.PI / 2;
    for (let s = 0; s < 3; s++) {
      const t = s / 3;
      const hx = CENTER + Math.cos(a1) * pentR * (1 - t) + Math.cos(a2) * pentR * t;
      const hy = CENTER + Math.sin(a1) * pentR * (1 - t) + Math.sin(a2) * pentR * t;
      particles.push({
        homeX: hx,
        homeY: hy,
        x: hx,
        y: hy,
        vx: 0,
        vy: 0,
        r: 2.3,
        color: "#34d399",
      });
    }
  }

  // 2. Five radiating seam lines from pentagon vertices to outer ring (25 particles)
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
    for (let s = 1; s <= 5; s++) {
      const dist = pentR + ((RADIUS - pentR) * s) / 5.5;
      const hx = CENTER + Math.cos(a) * dist;
      const hy = CENTER + Math.sin(a) * dist;
      particles.push({
        homeX: hx,
        homeY: hy,
        x: hx,
        y: hy,
        vx: 0,
        vy: 0,
        r: 2.1,
        color: "#38bdf8",
      });
    }
  }

  // 3. Outer sphere ring (36 particles)
  for (let i = 0; i < 36; i++) {
    const a = (i * 2 * Math.PI) / 36;
    const hx = CENTER + Math.cos(a) * RADIUS;
    const hy = CENTER + Math.sin(a) * RADIUS;
    particles.push({
      homeX: hx,
      homeY: hy,
      x: hx,
      y: hy,
      vx: 0,
      vy: 0,
      r: 2.4,
      color: i % 3 === 0 ? "#34d399" : "#ecfdf5",
    });
  }

  // 4. Inner Fibonacci lattice fill up to PARTICLE_COUNT
  const remaining = PARTICLE_COUNT - particles.length;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < remaining; i++) {
    const frac = (i + 0.5) / remaining;
    const dist = Math.sqrt(frac) * (RADIUS - 8);
    const a = i * goldenAngle;
    const hx = CENTER + Math.cos(a) * dist;
    const hy = CENTER + Math.sin(a) * dist;
    particles.push({
      homeX: hx,
      homeY: hy,
      x: hx,
      y: hy,
      vx: 0,
      vy: 0,
      r: 1.8 + (i % 3) * 0.35,
      color: COLORS[i % COLORS.length],
    });
  }

  return particles;
}

/**
 * Interactive ~120-particle football canvas for Home (/).
 * Mounts after browser idle, pauses when hidden/offscreen, and never mounts under reduced motion.
 */
export function ParticleFootball() {
  const reducedMotion = usePrefersReducedMotion();
  const [idleReady, setIdleReady] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (reducedMotion) {
      setIdleReady(false);
      return;
    }

    let cancelled = false;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    let idleId: number | null = null;
    let timerId: number | null = null;

    if (typeof win.requestIdleCallback === "function") {
      idleId = win.requestIdleCallback(
        () => {
          if (!cancelled) setIdleReady(true);
        },
        { timeout: 300 }
      );
    } else {
      timerId = window.setTimeout(() => {
        if (!cancelled) setIdleReady(true);
      }, 120);
    }

    return () => {
      cancelled = true;
      if (idleId !== null && typeof win.cancelIdleCallback === "function") {
        win.cancelIdleCallback(idleId);
      }
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
    };
  }, [reducedMotion]);

  useEffect(() => {
    if (!idleReady || reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const particles = buildFootballParticles();
    const heroHost =
      (canvas.closest("[data-fx-hero]") as HTMLElement | null) ||
      canvas.parentElement ||
      document.body;

    let pointerX = -9999;
    let pointerY = -9999;
    let pointerActive = false;
    let isVisible = true;
    let isTabVisible = typeof document !== "undefined" ? !document.hidden : true;
    let rafId: number | null = null;

    const scatterFromClient = (clientX: number, clientY: number, impulseBoost: number) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const scaleX = SIZE / rect.width;
      const scaleY = SIZE / rect.height;
      pointerX = (clientX - rect.left) * scaleX;
      pointerY = (clientY - rect.top) * scaleY;
      pointerActive = true;

      for (const p of particles) {
        const dx = p.x - pointerX;
        const dy = p.y - pointerY;
        const dist = Math.hypot(dx, dy);
        if (dist < 115 && dist > 0.01) {
          const force = ((115 - dist) / 115) * impulseBoost;
          p.vx += (dx / dist) * force;
          p.vy += (dy / dist) * force;
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      scatterFromClient(e.clientX, e.clientY, 5.2);
    };

    const onTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (touch) {
        scatterFromClient(touch.clientX, touch.clientY, 6.5);
      }
    };

    const onPointerLeave = () => {
      pointerActive = false;
      pointerX = -9999;
      pointerY = -9999;
    };

    const drawFrame = () => {
      ctx.clearRect(0, 0, SIZE, SIZE);

      // Subtle tactical glow ring behind particles
      const grad = ctx.createRadialGradient(CENTER, CENTER, 12, CENTER, CENTER, RADIUS + 24);
      grad.addColorStop(0, "rgba(16, 185, 129, 0.14)");
      grad.addColorStop(0.65, "rgba(56, 189, 248, 0.06)");
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(CENTER, CENTER, RADIUS + 24, 0, Math.PI * 2);
      ctx.fill();

      for (const p of particles) {
        if (pointerActive) {
          const dx = p.x - pointerX;
          const dy = p.y - pointerY;
          const dist = Math.hypot(dx, dy);
          if (dist < 95 && dist > 0.01) {
            const push = ((95 - dist) / 95) * 2.1;
            p.vx += (dx / dist) * push;
            p.vy += (dy / dist) * push;
          }
        }

        // Spring ease back to football formation
        p.vx += (p.homeX - p.x) * 0.065;
        p.vy += (p.homeY - p.y) * 0.065;
        p.vx *= 0.85;
        p.vy *= 0.85;
        p.x += p.vx;
        p.y += p.vy;

        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const tick = () => {
      if (!isVisible || !isTabVisible) {
        rafId = null;
        return;
      }
      drawFrame();
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId === null && isVisible && isTabVisible) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const onVisibilityChange = () => {
      isTabVisible = !document.hidden;
      if (isTabVisible) startLoop();
      else stopLoop();
    };

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          isVisible = entries.some((entry) => entry.isIntersecting);
          if (isVisible) startLoop();
          else stopLoop();
        },
        { threshold: 0.05 }
      );
      observer.observe(canvas);
    }

    heroHost.addEventListener("pointermove", onPointerMove, { passive: true });
    heroHost.addEventListener("pointerleave", onPointerLeave, { passive: true });
    heroHost.addEventListener("touchmove", onTouchMove, { passive: true });
    heroHost.addEventListener("touchend", onPointerLeave, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);

    // Draw initial frame synchronously so canvas is immediately non-blank
    drawFrame();
    startLoop();

    return () => {
      stopLoop();
      observer?.disconnect();
      heroHost.removeEventListener("pointermove", onPointerMove);
      heroHost.removeEventListener("pointerleave", onPointerLeave);
      heroHost.removeEventListener("touchmove", onTouchMove);
      heroHost.removeEventListener("touchend", onPointerLeave);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [idleReady, reducedMotion]);

  if (reducedMotion || !idleReady) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none max-w-[320px] max-h-[320px] w-[240px] h-[240px] sm:w-[300px] sm:h-[300px] lg:w-[320px] lg:h-[320px]"
    >
      <canvas
        ref={canvasRef}
        data-testid="particle-football-canvas"
        width={SIZE}
        height={SIZE}
        aria-hidden="true"
        className="w-full h-full pointer-events-none block"
      />
    </div>
  );
}
