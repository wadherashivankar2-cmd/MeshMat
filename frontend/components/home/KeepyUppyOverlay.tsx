"use client";

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";

export interface KeepyUppyHandle {
  launchBurst: (originX: number, originY: number) => void;
}

interface BallEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  vr: number;
  size: number;
  lastKickMs: number;
}

interface BurstRing {
  id: number;
  x: number;
  y: number;
}

const GRAVITY_PX_S2 = 1150;
const KICK_IMPULSE_VY = -650;
const BALL_SIZE_PX = 44;
const MAX_ACTIVE_BALLS = 12;

export const KeepyUppyOverlay = forwardRef<KeepyUppyHandle>(function KeepyUppyOverlay(_props, ref) {
  const [ballItems, setBallItems] = useState<Array<{ id: number; x: number; y: number; size: number }>>([]);
  const [bursts, setBursts] = useState<BurstRing[]>([]);

  const ballsRef = useRef<BallEntity[]>([]);
  const ballElsRef = useRef<Map<number, HTMLButtonElement>>(new Map());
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

  const startLoop = useCallback(() => {
    if (rafRef.current !== null) return;
    lastTimeRef.current = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;

      const maxH = typeof window !== "undefined" ? window.innerHeight + 60 : 900;
      const maxW = typeof window !== "undefined" ? window.innerWidth : 1280;
      let removedAny = false;

      const surviving: BallEntity[] = [];
      for (const ball of ballsRef.current) {
        ball.vy += GRAVITY_PX_S2 * dt;
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;
        ball.angle += ball.vr * dt;

        const half = ball.size / 2;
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
          el.style.transform = `translate3d(${(ball.x - half).toFixed(1)}px, ${(ball.y - half).toFixed(1)}px, 0) rotate(${ball.angle.toFixed(1)}deg)`;
        }
        surviving.push(ball);
      }

      if (removedAny) {
        ballsRef.current = surviving;
        syncBallState();
      }

      if (ballsRef.current.length > 0) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [syncBallState]);

  useEffect(() => {
    return () => {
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
        const vr = (vx >= 0 ? 1 : -1) * (180 + Math.random() * 220);
        return {
          id: nextIdRef.current++,
          x: originX + (Math.random() - 0.5) * 24,
          y: originY + (Math.random() - 0.5) * 10,
          vx,
          vy,
          angle: Math.random() * 360,
          vr,
          size: BALL_SIZE_PX,
          lastKickMs: 0,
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
      ball.vr = (ball.vx >= 0 ? 1 : -1) * (540 + Math.random() * 320);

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
      {/* Emerald burst rings on juggle kick */}
      {bursts.map((ring) => (
        <div
          key={`ring_${ring.id}`}
          aria-hidden="true"
          style={{ left: `${ring.x}px`, top: `${ring.y}px` }}
          className="absolute -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full border-2 border-emerald-400/90 shadow-[0_0_16px_rgba(16,185,129,0.65)] animate-keepy-uppy-burst pointer-events-none"
        />
      ))}

      {/* Active airborne footballs */}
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
          className="absolute top-0 left-0 pointer-events-auto cursor-pointer select-none rounded-full flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
        >
          <svg
            width={b.size}
            height={b.size}
            viewBox="0 0 24 24"
            className="w-full h-full drop-shadow-[0_6px_12px_rgba(0,0,0,0.6)]"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id={`juggle-shade-${b.id}`} cx="34%" cy="28%" r="72%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="65%" stopColor="#f1f5f9" />
                <stop offset="100%" stopColor="#94a3b8" />
              </radialGradient>
              <clipPath id={`juggle-clip-${b.id}`}>
                <circle cx="12" cy="12" r="10.2" />
              </clipPath>
            </defs>
            <circle cx="12" cy="12" r="10.2" fill={`url(#juggle-shade-${b.id})`} />
            <g clipPath={`url(#juggle-clip-${b.id})`}>
              <line x1="12" y1="8.1" x2="12" y2="2.8" stroke="#0f172a" strokeWidth="1" />
              <line x1="15.7" y1="10.8" x2="20.8" y2="9.1" stroke="#0f172a" strokeWidth="1" />
              <line x1="14.3" y1="15.2" x2="17.4" y2="19.7" stroke="#0f172a" strokeWidth="1" />
              <line x1="9.7" y1="15.2" x2="6.6" y2="19.7" stroke="#0f172a" strokeWidth="1" />
              <line x1="8.3" y1="10.8" x2="3.2" y2="9.1" stroke="#0f172a" strokeWidth="1" />
              <polygon points="12,8.1 15.7,10.8 14.3,15.2 9.7,15.2 8.3,10.8" fill="#0f172a" />
              <polygon points="12,2.8 15.2,1.5 13.8,-1.2 10.2,-1.2 8.8,1.5" fill="#0f172a" />
              <polygon points="20.8,9.1 23.6,7.4 24.8,10.8 22.3,13.1" fill="#0f172a" />
              <polygon points="17.4,19.7 21.4,18.2 22.6,21.7 19,24.2" fill="#0f172a" />
              <polygon points="6.6,19.7 5,24.2 1.4,21.7 2.6,18.2" fill="#0f172a" />
              <polygon points="3.2,9.1 1.7,13.1 -0.8,10.8 0.4,7.4" fill="#0f172a" />
            </g>
            <circle cx="12" cy="12" r="10.2" fill="none" stroke="#0f172a" strokeWidth="1.25" />
          </svg>
        </button>
      ))}
    </div>
  );
});
