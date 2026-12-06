"use client";

import React, { useEffect, useRef } from "react";
import {
  createParticles,
  isSettled,
  sampleFootballTargets,
  step,
  type Particle,
  type PointerState,
} from "@/lib/home/football-particles";

const COLOR_TEAL = "#2dd4bf";
const COLOR_WHITE = "#f1f5f9";

export interface HeroFootballDotsProps {
  onLoopChange: (state: "running" | "stopped") => void;
  onCanvasReady: (ready: boolean) => void;
}

export function HeroFootballDots({ onLoopChange, onCanvasReady }: HeroFootballDotsProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      onCanvasReady(false);
      return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      onCanvasReady(false);
      return;
    }

    onCanvasReady(true);

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let size = 0;
    let dpr = 1;
    let particles: Particle[] = [];
    let rafId: number | null = null;
    let lastTime = 0;
    let inView = true;
    const pointer: PointerState = { x: 0, y: 0, active: false };

    const setLoop = (next: "running" | "stopped") => {
      onLoopChange(next);
    };

    const draw = () => {
      if (size <= 0) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      ctx.fillStyle = COLOR_TEAL;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (p.color !== 0) continue;
        const half = p.size * 0.5;
        ctx.fillRect(p.x - half, p.y - half, p.size, p.size);
      }

      ctx.fillStyle = COLOR_WHITE;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (p.color !== 1) continue;
        const half = p.size * 0.5;
        ctx.fillRect(p.x - half, p.y - half, p.size, p.size);
      }
    };

    const stopLoop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      setLoop("stopped");
    };

    const tick = (now: number) => {
      if (document.hidden || !inView) {
        pointer.active = false;
        stopLoop();
        return;
      }

      const dt = lastTime > 0 ? now - lastTime : 16.667;
      lastTime = now;

      step(particles, pointer, dt, { footballSize: size });
      draw();

      if (isSettled(particles, pointer)) {
        draw();
        stopLoop();
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (prefersReducedMotion || document.hidden || !inView) return;
      if (rafId !== null) return;
      lastTime = performance.now();
      setLoop("running");
      rafId = requestAnimationFrame(tick);
    };

    const rebuild = (nextSize: number) => {
      if (nextSize <= 0) return;
      size = nextSize;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);

      const isDesktop = window.innerWidth >= 1024;
      const count = isDesktop ? 2600 : 1400;
      const targets = sampleFootballTargets(count, size, 1337);
      particles = createParticles(targets);
      draw();
    };

    const rect = canvas.getBoundingClientRect();
    rebuild(Math.round(Math.min(rect.width, rect.height)) || 360);
    setLoop("stopped");

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const next = Math.round(Math.min(entry.contentRect.width, entry.contentRect.height));
        if (next <= 0) continue;
        if (size === 0 || Math.abs(next - size) / size > 0.08) {
          rebuild(next);
        }
      }
    });
    resizeObserver.observe(canvas);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        inView = entry.isIntersecting;
        if (!inView) {
          pointer.active = false;
          stopLoop();
        }
      },
      { threshold: 0.01 }
    );
    intersectionObserver.observe(canvas);

    const onVisibilityChange = () => {
      if (document.hidden) {
        pointer.active = false;
        stopLoop();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    const updatePointer = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      pointer.x = e.clientX - box.left;
      pointer.y = e.clientY - box.top;
      pointer.active = true;
      startLoop();
    };

    const clearPointer = () => {
      pointer.active = false;
      startLoop();
    };

    if (!prefersReducedMotion) {
      canvas.addEventListener("pointermove", updatePointer);
      canvas.addEventListener("pointerdown", updatePointer);
      canvas.addEventListener("pointerleave", clearPointer);
      canvas.addEventListener("pointercancel", clearPointer);
      canvas.addEventListener("pointerup", clearPointer);
    }

    return () => {
      stopLoop();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      canvas.removeEventListener("pointermove", updatePointer);
      canvas.removeEventListener("pointerdown", updatePointer);
      canvas.removeEventListener("pointerleave", clearPointer);
      canvas.removeEventListener("pointercancel", clearPointer);
      canvas.removeEventListener("pointerup", clearPointer);
    };
  }, [onCanvasReady, onLoopChange]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="hero-football-canvas"
      aria-hidden="true"
      className="absolute inset-0 w-full h-full block"
      style={{ pointerEvents: "auto", touchAction: "pan-y" }}
    />
  );
}
