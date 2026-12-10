"use client";

import React, { useEffect, useRef } from "react";
import { computeFootballSide, themeGrey } from "@/lib/home/football-particles";
import {
  buildStarballParticles,
  impulseStarball,
  isStarballSettled,
  stepStarball,
  type StarballParticle,
  type StarballPointer,
} from "@/lib/home/starball-particles";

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
    let particles: StarballParticle[] = [];
    let rafId: number | null = null;
    let lastTime = 0;
    let inView = true;
    let isLightTheme = document.documentElement.getAttribute("data-theme") === "light";
    const pointer: StarballPointer = { x: 0, y: 0, active: false };
    let ballRepulsors: StarballPointer[] = [];

    const setLoop = (next: "running" | "stopped") => {
      onLoopChange(next);
    };

    const draw = () => {
      if (size <= 0) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      if (isLightTheme) {
        ctx.fillStyle = themeGrey("light");
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          const half = p.size * 0.5;
          ctx.globalAlpha = p.alpha;
          ctx.fillRect(p.x - half, p.y - half, p.size, p.size);
        }
      } else {
        let lastFill = "";
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          if (p.color !== lastFill) {
            ctx.fillStyle = p.color;
            lastFill = p.color;
          }
          const half = p.size * 0.5;
          ctx.globalAlpha = p.alpha;
          ctx.fillRect(p.x - half, p.y - half, p.size, p.size);
        }
      }
      ctx.globalAlpha = 1;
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

      stepStarball(particles, pointer, dt, ballRepulsors);
      draw();

      if (isStarballSettled(particles, pointer, ballRepulsors.length > 0)) {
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

    const measureSize = (fallbackRect?: { width: number; height: number }): number => {
      const isDesktop = window.innerWidth >= 1024;
      const leftCol = canvas.closest('[data-testid="hero-left-col"]');
      const grid = canvas.closest('[data-testid="hero-bottom-grid"]');
      if (isDesktop && leftCol && grid) {
        const colW = leftCol.getBoundingClientRect().width;
        const blockH = grid.getBoundingClientRect().height;
        const computed = Math.round(computeFootballSide(colW, blockH, "desktop"));
        if (computed > 0) return computed;
      }
      if (!isDesktop) {
        const computed = Math.round(
          computeFootballSide(window.innerWidth, window.innerHeight, "mobile")
        );
        const rectW = fallbackRect?.width ?? canvas.getBoundingClientRect().width;
        if (rectW > 0) return Math.min(computed, Math.round(rectW));
        if (computed > 0) return computed;
      }
      const rect = fallbackRect ?? canvas.getBoundingClientRect();
      return Math.round(Math.min(rect.width, rect.height)) || 360;
    };

    const rebuild = (nextSize: number) => {
      if (nextSize <= 0) return;
      size = nextSize;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);

      particles = buildStarballParticles(size, size);
      draw();
    };

    rebuild(measureSize());
    setLoop("stopped");

    const themeObserver = new MutationObserver(() => {
      const nextIsLight = document.documentElement.getAttribute("data-theme") === "light";
      if (nextIsLight !== isLightTheme) {
        isLightTheme = nextIsLight;
        draw();
      }
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const next = measureSize(entry.contentRect);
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
      impulseStarball(particles, pointer);
      draw();
      startLoop();
    };

    const clearPointer = () => {
      pointer.active = false;
      startLoop();
    };

    const handleKeepyBalls = (e: Event) => {
      const detail = (e as CustomEvent<Array<{ x: number; y: number; r: number }>>).detail;
      if (!Array.isArray(detail) || detail.length === 0) {
        ballRepulsors = [];
        return;
      }
      const box = canvas.getBoundingClientRect();
      ballRepulsors = detail
        .map((b) => ({
          x: b.x - box.left,
          y: b.y - box.top,
          active: true,
        }))
        .filter((b) => b.x > -140 && b.x < box.width + 140 && b.y > -140 && b.y < box.height + 140);
      if (ballRepulsors.length > 0) {
        for (let i = 0; i < ballRepulsors.length; i++) {
          impulseStarball(particles, ballRepulsors[i]);
        }
        startLoop();
      }
    };

    if (!prefersReducedMotion) {
      canvas.addEventListener("pointermove", updatePointer);
      canvas.addEventListener("pointerdown", updatePointer);
      canvas.addEventListener("pointerleave", clearPointer);
      canvas.addEventListener("pointercancel", clearPointer);
      canvas.addEventListener("pointerup", clearPointer);
      window.addEventListener("meshmat:keepy-uppy-balls", handleKeepyBalls);
    }

    return () => {
      stopLoop();
      themeObserver.disconnect();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      canvas.removeEventListener("pointermove", updatePointer);
      canvas.removeEventListener("pointerdown", updatePointer);
      canvas.removeEventListener("pointerleave", clearPointer);
      canvas.removeEventListener("pointercancel", clearPointer);
      canvas.removeEventListener("pointerup", clearPointer);
      window.removeEventListener("meshmat:keepy-uppy-balls", handleKeepyBalls);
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
