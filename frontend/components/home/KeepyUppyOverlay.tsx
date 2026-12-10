"use client";

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { drawDetailedParticleFootball } from "@/components/ui/detailed-football";

export interface KeepyUppyHandle {
  launchBurst: (originX: number, originY: number) => void;
}

interface BallEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rx: number;
  ry: number;
  rz: number;
  vr: number;
  size: number;
  lastKickMs: number;
  barrierActive: boolean;
}

interface BurstRing {
  id: number;
  x: number;
  y: number;
}

const GRAVITY_PX_S2 = 1150;
const KICK_IMPULSE_VY = -650;
const BALL_SIZE_PX = 48;
const MAX_ACTIVE_BALLS = 12;
const BARRIER_MAX_DY = 115;
const BARRIER_MAX_DX = 95;
const BARRIER_REPULSION_ACCEL = 980;
const BARRIER_UPWARD_CUSHION_VY = -130;

export const KeepyUppyOverlay = forwardRef<KeepyUppyHandle>(function KeepyUppyOverlay(_props, ref) {
  const [ballItems, setBallItems] = useState<Array<{ id: number; x: number; y: number; size: number }>>([]);
  const [bursts, setBursts] = useState<BurstRing[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ballsRef = useRef<BallEntity[]>([]);
  const ballElsRef = useRef<Map<number, HTMLButtonElement>>(new Map());
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -9999,
    y: -9999,
    active: false,
  });
  const colliderRectsRef = useRef<DOMRect[]>([]);
  const lastColliderScanRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const nextIdRef = useRef<number>(1);
  const burstTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const syncBallState = useCallback(() => {
    setBallItems(
      ballsRef.current.map((b) => ({
        id: b.id,
        x: b.x,
        y: b.y,
        size: b.size,
      }))
    );
  }, []);

  const drawOverlayCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    for (let i = 0; i < ballsRef.current.length; i++) {
      const ball = ballsRef.current[i];
      const radius = ball.size * 0.5;

      // Subtle faint emerald barrier shimmer arc under the ball when cursor barrier is active
      if (ball.barrierActive) {
        ctx.save();
        const arcR = radius * 1.18;
        const arcY = ball.y + radius * 0.35;
        const grad = ctx.createLinearGradient(ball.x - arcR, arcY, ball.x + arcR, arcY);
        grad.addColorStop(0, "rgba(16, 185, 129, 0)");
        grad.addColorStop(0.5, "rgba(52, 211, 153, 0.58)");
        grad.addColorStop(1, "rgba(16, 185, 129, 0)");
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(ball.x, arcY, arcR, Math.PI * 0.14, Math.PI * 0.86);
        ctx.stroke();

        // Soft emerald cushion glow beneath ball
        const glowGrad = ctx.createRadialGradient(
          ball.x,
          ball.y + radius * 1.05,
          2,
          ball.x,
          ball.y + radius * 1.05,
          radius * 1.25
        );
        glowGrad.addColorStop(0, "rgba(16, 185, 129, 0.22)");
        glowGrad.addColorStop(1, "rgba(16, 185, 129, 0)");
        ctx.fillStyle = glowGrad;
        ctx.beginPath();
        ctx.arc(ball.x, ball.y + radius * 1.05, radius * 1.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      drawDetailedParticleFootball(
        ctx,
        ball.x,
        ball.y,
        radius,
        ball.rx,
        ball.ry,
        ball.rz,
        { glow: ball.barrierActive ? 1.18 : 1.0 }
      );
    }
  }, []);

  const refreshColliders = useCallback((now: number) => {
    if (typeof document === "undefined") return;
    if (now - lastColliderScanRef.current < 160 && colliderRectsRef.current.length > 0) return;
    lastColliderScanRef.current = now;
    const nodes = document.querySelectorAll<HTMLElement>(
      'button:not([data-testid="keepy-uppy-ball"]):not([data-testid="meshmat-brand-logo"]), [role="button"]:not([data-testid="keepy-uppy-ball"]):not([data-testid="meshmat-brand-logo"]), [data-testid="home-hero-media"], img'
    );
    const rects: DOMRect[] = [];
    nodes.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width > 8 && r.height > 8 && r.bottom > 0 && r.top < window.innerHeight) {
        rects.push(r);
      }
    });
    colliderRectsRef.current = rects;
  }, []);

  const emitBallPositions = useCallback((balls: BallEntity[]) => {
    if (typeof window === "undefined") return;
    const detail = balls.map((b) => ({ x: b.x, y: b.y, r: b.size * 0.5 }));
    window.dispatchEvent(new CustomEvent("meshmat:keepy-uppy-balls", { detail }));
  }, []);

  const startLoop = useCallback(() => {
    if (rafRef.current !== null) return;
    lastTimeRef.current = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;
      refreshColliders(now);

      const maxH = typeof window !== "undefined" ? window.innerHeight + 60 : 900;
      const maxW = typeof window !== "undefined" ? window.innerWidth : 1280;
      const ptr = pointerRef.current;
      const colliders = colliderRectsRef.current;
      let removedAny = false;

      const surviving: BallEntity[] = [];
      for (const ball of ballsRef.current) {
        ball.vy += GRAVITY_PX_S2 * dt;

        // Hover-below cursor barrier deflection
        let barrierActive = false;
        if (ptr.active && ptr.y > ball.y) {
          const dy = ptr.y - ball.y;
          const dx = Math.abs(ball.x - ptr.x);
          if (dy <= BARRIER_MAX_DY && dx <= BARRIER_MAX_DX) {
            barrierActive = true;
            const dir = ball.x >= ptr.x ? 1 : -1;
            const proximity = 1 - dy / BARRIER_MAX_DY;
            const accel = BARRIER_REPULSION_ACCEL * (0.65 + 0.65 * proximity);
            ball.vx = Math.max(-540, Math.min(540, ball.vx + dir * accel * dt));
            ball.vy = Math.min(ball.vy, BARRIER_UPWARD_CUSHION_VY);
            ball.vr += dir * 3.5 * dt;
          }
        }
        ball.barrierActive = barrierActive;

        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;

        // Solid UI button / hero image collider bounces
        const half = ball.size / 2;
        for (let c = 0; c < colliders.length; c++) {
          const rect = colliders[c];
          const closestX = Math.max(rect.left, Math.min(ball.x, rect.right));
          const closestY = Math.max(rect.top, Math.min(ball.y, rect.bottom));
          const dx = ball.x - closestX;
          const dy = ball.y - closestY;
          const distSq = dx * dx + dy * dy;
          if (distSq < half * half) {
            if (Math.abs(dy) >= Math.abs(dx)) {
              if (dy <= 0) {
                // Top surface bounce + gentle horizontal roll toward edge
                ball.y = rect.top - half;
                ball.vy = -Math.abs(ball.vy) * 0.62;
                const centerX = (rect.left + rect.right) * 0.5;
                const rollDir = ball.x < centerX ? -1 : 1;
                ball.vx += rollDir * 35;
                ball.vr += rollDir * 1.4;
              } else {
                ball.y = rect.bottom + half;
                ball.vy = Math.abs(ball.vy) * 0.55;
              }
            } else {
              const sideDir = dx >= 0 ? 1 : -1;
              ball.x = sideDir > 0 ? rect.right + half : rect.left - half;
              ball.vx = sideDir * Math.max(90, Math.abs(ball.vx) * 0.65);
              ball.vr = -ball.vr * 0.8;
            }
          }
        }

        // Realistic 3D spin coupled to horizontal & vertical motion
        ball.ry += (ball.vx * 0.015 + ball.vr * 0.55) * dt;
        ball.rx += (ball.vy * 0.008 + Math.abs(ball.vr) * 0.25) * dt;
        ball.rz += ball.vr * 0.4 * dt;

        if (ball.x < half + 4) {
          ball.x = half + 4;
          ball.vx = Math.abs(ball.vx) * 0.78;
        } else if (ball.x > maxW - half - 4) {
          ball.x = maxW - half - 4;
          ball.vx = -Math.abs(ball.vx) * 0.78;
        }

        if (ball.y > maxH) {
          removedAny = true;
          continue;
        }

        const el = ballElsRef.current.get(ball.id);
        if (el) {
          el.style.transform = `translate3d(${(ball.x - half).toFixed(1)}px, ${(ball.y - half).toFixed(1)}px, 0)`;
        }
        surviving.push(ball);
      }

      if (removedAny) {
        ballsRef.current = surviving;
        syncBallState();
      }

      drawOverlayCanvas();
      emitBallPositions(ballsRef.current);

      if (ballsRef.current.length > 0) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [drawOverlayCanvas, emitBallPositions, refreshColliders, syncBallState]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handlePointerMove = (e: PointerEvent) => {
      pointerRef.current.x = e.clientX;
      pointerRef.current.y = e.clientY;
      pointerRef.current.active = true;
    };
    const handlePointerLeave = () => {
      pointerRef.current.active = false;
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointercancel", handlePointerLeave);
    window.addEventListener("blur", handlePointerLeave);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointercancel", handlePointerLeave);
      window.removeEventListener("blur", handlePointerLeave);
      stopLoop();
      burstTimersRef.current.forEach((timer) => clearTimeout(timer));
      burstTimersRef.current.clear();
    };
  }, [stopLoop]);

  const spawnBurstRing = useCallback((x: number, y: number) => {
    const ringId = nextIdRef.current++;
    setBursts((prev) => [...prev, { id: ringId, x, y }]);
    const timer = setTimeout(() => {
      setBursts((prev) => prev.filter((r) => r.id !== ringId));
      burstTimersRef.current.delete(timer);
    }, 450);
    burstTimersRef.current.add(timer);
  }, []);

  const launchBurst = useCallback(
    (originX: number, originY: number) => {
      if (typeof window === "undefined") return;
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        return;
      }

      const spreads: [number, number][] = [
        [-250, -110],
        [-70, 70],
        [110, 250],
      ];

      const spawned: BallEntity[] = spreads.map(([minVx, maxVx]) => {
        const vx = minVx + Math.random() * (maxVx - minVx);
        const vy = -(220 + Math.random() * 140);
        const vr = (vx >= 0 ? 1 : -1) * (2.6 + Math.random() * 2.8);
        return {
          id: nextIdRef.current++,
          x: originX + (Math.random() - 0.5) * 24,
          y: originY + (Math.random() - 0.5) * 10,
          vx,
          vy,
          rx: Math.random() * Math.PI * 2,
          ry: Math.random() * Math.PI * 2,
          rz: Math.random() * Math.PI * 2,
          vr,
          size: BALL_SIZE_PX,
          lastKickMs: 0,
          barrierActive: false,
        };
      });

      const combined = [...ballsRef.current, ...spawned];
      ballsRef.current =
        combined.length > MAX_ACTIVE_BALLS
          ? combined.slice(combined.length - MAX_ACTIVE_BALLS)
          : combined;

      syncBallState();
      startLoop();
    },
    [startLoop, syncBallState]
  );

  useImperativeHandle(
    ref,
    () => ({
      launchBurst,
    }),
    [launchBurst]
  );

  const kickBall = useCallback(
    (ballId: number, clientX?: number) => {
      const ball = ballsRef.current.find((b) => b.id === ballId);
      if (!ball) return;
      const now = performance.now();
      if (now - ball.lastKickMs < 90) return;
      ball.lastKickMs = now;

      const offsetX = typeof clientX === "number" && clientX > 0 ? clientX - ball.x : 0;
      ball.vy = KICK_IMPULSE_VY;
      ball.vx = Math.max(-460, Math.min(460, ball.vx * 0.45 - offsetX * 8.5 + (Math.random() - 0.5) * 60));
      ball.vr = (ball.vx >= 0 ? 1 : -1) * (7.5 + Math.random() * 4.5);

      spawnBurstRing(ball.x, ball.y);
      startLoop();
    },
    [spawnBurstRing, startLoop]
  );

  if (ballItems.length === 0 && bursts.length === 0) {
    return null;
  }

  return (
    <div
      data-testid="keepy-uppy-overlay"
      className="fixed inset-0 z-50 pointer-events-none overflow-hidden"
    >
      {/* 60fps 3D geodesic particle footballs & cursor barrier shimmer canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none"
      />

      {/* Emerald burst rings on juggle kick */}
      {bursts.map((ring) => (
        <div
          key={`ring_${ring.id}`}
          aria-hidden="true"
          style={{ left: `${ring.x}px`, top: `${ring.y}px` }}
          className="absolute -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full border-2 border-emerald-400/90 shadow-[0_0_16px_rgba(16,185,129,0.65)] animate-keepy-uppy-burst pointer-events-none"
        />
      ))}

      {/* Accessible hit-target buttons synced to each 3D airborne football */}
      {ballItems.map((b) => (
        <button
          key={b.id}
          type="button"
          data-testid="keepy-uppy-ball"
          aria-label="Kick football to juggle"
          ref={(el) => {
            if (el) {
              ballElsRef.current.set(b.id, el);
            } else {
              ballElsRef.current.delete(b.id);
            }
          }}
          onPointerDown={(e) => {
            e.stopPropagation();
            kickBall(b.id, e.clientX);
          }}
          onClick={(e) => {
            e.stopPropagation();
            kickBall(b.id, e.clientX);
          }}
          style={{
            width: `${b.size}px`,
            height: `${b.size}px`,
            transform: `translate3d(${(b.x - b.size / 2).toFixed(1)}px, ${(b.y - b.size / 2).toFixed(1)}px, 0)`,
            willChange: "transform",
          }}
          className="absolute top-0 left-0 pointer-events-auto cursor-pointer select-none rounded-full bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
        />
      ))}
    </div>
  );
});
