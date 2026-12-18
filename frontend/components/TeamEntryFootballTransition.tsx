"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";

export interface TeamEntryTransitionOptions {
  targetPath?: string;
  onNavigate: (path: string) => void;
  onBeforeNavigate?: () => void;
}

export interface SnapshotTile {
  id: string;
  left: number;
  top: number;
  width: number;
  height: number;
  dx: number;
  dy: number;
  arcX: number;
  arcY: number;
  rotDeg: number;
  delayMs: number;
  durationMs: number;
  bg: string;
  borderColor: string;
  borderRadius: string;
  label: string;
}

export interface PuzzlePanel {
  id: string;
  points: string;
  isPentagon: boolean;
  avgZ: number;
  shade: number;
  startX: number;
  startY: number;
  arcX: number;
  arcY: number;
  startRot: number;
  delayMs: number;
}

export const ENTRY_TRANSITION_TIMINGS = {
  phase1AssembleMs: 860,
  phase2AnticipateMs: 100,
  phase2ShootMs: 420,
  phase2TotalMs: 520,
  flashLeadMs: 150,
  phase3DissolveMs: 440,
  navigationSafetyMs: 360,
  reducedFadeMs: 150,
} as const;

export type TransitionPhase =
  | "idle"
  | "assembling"
  | "shooting"
  | "navigating"
  | "revealing"
  | "reduced_in"
  | "reduced_out";

export interface TransitionHostState {
  phase: TransitionPhase;
  snapshots: SnapshotTile[];
  flashActive: boolean;
  isReduced: boolean;
}

interface TransitionStartPayload {
  targetPath: string;
  onNavigate: (path: string) => void;
  onBeforeNavigate?: () => void;
  snapshots: SnapshotTile[];
  reducedMotion: boolean;
}

type TransitionListener = (payload: TransitionStartPayload) => void;

export interface TeamEntryTransitionController {
  start: (payload: TransitionStartPayload) => void;
  notifyPathname: (pathname: string | null | undefined) => void;
  beginReveal: () => void;
  dispose: () => void;
}

/**
 * Pure timer-driven controller shared by the portal host and unit tests so
 * reduced-motion fallbacks, phase transitions, and cleanup are verified directly.
 */
export function createTeamEntryTransitionController(
  onStateChange: (state: TransitionHostState) => void
): TeamEntryTransitionController {
  const timers = new Set<ReturnType<typeof setTimeout>>();
  let rafId: number | null = null;
  let phase: TransitionPhase = "idle";
  let snapshots: SnapshotTile[] = [];
  let flashActive = false;
  let isReduced = false;
  let targetPath = "/squad";
  let onNavigate: ((path: string) => void) | null = null;
  let onBeforeNavigate: (() => void) | null = null;

  const emit = () => {
    onStateChange({ phase, snapshots, flashActive, isReduced });
  };

  const clearAllTimers = () => {
    timers.forEach((id) => {
      clearTimeout(id);
    });
    timers.clear();
    if (rafId !== null && typeof window !== "undefined" && typeof window.cancelAnimationFrame === "function") {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  const addTimer = (fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
  };

  const beginReveal = () => {
    clearAllTimers();
    if (isReduced) {
      phase = "reduced_out";
      emit();
      addTimer(() => {
        phase = "idle";
        flashActive = false;
        snapshots = [];
        isReduced = false;
        setTransitionActiveFlag(false);
        emit();
      }, ENTRY_TRANSITION_TIMINGS.reducedFadeMs);
      return;
    }

    phase = "revealing";
    emit();
    addTimer(() => {
      phase = "idle";
      flashActive = false;
      snapshots = [];
      isReduced = false;
      setTransitionActiveFlag(false);
      emit();
    }, ENTRY_TRANSITION_TIMINGS.phase3DissolveMs);
  };

  const start = (payload: TransitionStartPayload) => {
    clearAllTimers();
    targetPath = payload.targetPath;
    onNavigate = payload.onNavigate;
    onBeforeNavigate = payload.onBeforeNavigate ?? null;
    isReduced = payload.reducedMotion;

    if (payload.reducedMotion) {
      snapshots = [];
      flashActive = false;
      phase = "reduced_in";
      emit();

      addTimer(() => {
        phase = "navigating";
        emit();
        onBeforeNavigate?.();
        onNavigate?.(targetPath);

        addTimer(() => {
          beginReveal();
        }, ENTRY_TRANSITION_TIMINGS.navigationSafetyMs);
      }, ENTRY_TRANSITION_TIMINGS.reducedFadeMs);
      return;
    }

    snapshots = payload.snapshots;
    flashActive = false;
    phase = "assembling";
    emit();

    addTimer(() => {
      phase = "shooting";
      emit();

      const flashDelay =
        ENTRY_TRANSITION_TIMINGS.phase2TotalMs - ENTRY_TRANSITION_TIMINGS.flashLeadMs;
      addTimer(() => {
        flashActive = true;
        emit();
      }, flashDelay);

      addTimer(() => {
        phase = "navigating";
        emit();
        onBeforeNavigate?.();
        onNavigate?.(targetPath);

        addTimer(() => {
          beginReveal();
        }, ENTRY_TRANSITION_TIMINGS.navigationSafetyMs);
      }, ENTRY_TRANSITION_TIMINGS.phase2TotalMs);
    }, ENTRY_TRANSITION_TIMINGS.phase1AssembleMs);
  };

  const notifyPathname = (pathname: string | null | undefined) => {
    if (phase !== "navigating") return;
    if (pathname && pathname.startsWith(targetPath)) {
      if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
        rafId = window.requestAnimationFrame(() => {
          rafId = null;
          beginReveal();
        });
      } else {
        beginReveal();
      }
    }
  };

  const dispose = () => {
    clearAllTimers();
    phase = "idle";
    flashActive = false;
    snapshots = [];
    isReduced = false;
    onNavigate = null;
    onBeforeNavigate = null;
    setTransitionActiveFlag(false);
  };

  return { start, notifyPathname, beginReveal, dispose };
}

let registeredListener: TransitionListener | null = null;
let transitionActiveFlag = false;
const activeSubscribers = new Set<(active: boolean) => void>();

function setTransitionActiveFlag(next: boolean): void {
  if (transitionActiveFlag === next) return;
  transitionActiveFlag = next;
  activeSubscribers.forEach((cb) => {
    try {
      cb(next);
    } catch {
      // ignore subscriber error
    }
  });
}

export function isTeamEntryTransitionActive(): boolean {
  return transitionActiveFlag;
}

export function registerTeamEntryTransitionHostForTest(
  listener: TransitionListener | null
): void {
  registeredListener = listener;
}

export function subscribeTeamEntryTransitionActive(
  cb: (active: boolean) => void
): () => void {
  activeSubscribers.add(cb);
  return () => {
    activeSubscribers.delete(cb);
  };
}

export function prefersReducedMotionNow(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function norm3(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function dot3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function sub3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function rotateEuler3(v: Vec3, rx: number, ry: number, rz: number): Vec3 {
  const cosX = Math.cos(rx);
  const sinX = Math.sin(rx);
  const y1 = v.y * cosX - v.z * sinX;
  const z1 = v.y * sinX + v.z * cosX;
  const x1 = v.x;

  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);
  const x2 = x1 * cosY + z1 * sinY;
  const z2 = -x1 * sinY + z1 * cosY;
  const y2 = y1;

  const cosZ = Math.cos(rz);
  const sinZ = Math.sin(rz);
  return {
    x: x2 * cosZ - y2 * sinZ,
    y: x2 * sinZ + y2 * cosZ,
    z: z2,
  };
}

/**
 * Generates interlocking hexagonal & pentagonal SVG puzzle panels from a
 * true 3D truncated icosahedron projected onto a 200x200 viewBox (radius 88).
 */
export function generateTelstarPuzzlePanels(
  rx = 0.24,
  ry = -0.18,
  rz = 0.12
): PuzzlePanel[] {
  const phi = (1 + Math.sqrt(5)) / 2;
  const icoVerts: Vec3[] = [
    { x: 0, y: 1, z: phi },
    { x: 0, y: -1, z: phi },
    { x: 0, y: 1, z: -phi },
    { x: 0, y: -1, z: -phi },
    { x: 1, y: phi, z: 0 },
    { x: -1, y: phi, z: 0 },
    { x: 1, y: -phi, z: 0 },
    { x: -1, y: -phi, z: 0 },
    { x: phi, y: 0, z: 1 },
    { x: -phi, y: 0, z: 1 },
    { x: phi, y: 0, z: -1 },
    { x: -phi, y: 0, z: -1 },
  ].map(norm3);

  const neighbors: number[][] = icoVerts.map(() => []);
  for (let i = 0; i < icoVerts.length; i++) {
    for (let j = i + 1; j < icoVerts.length; j++) {
      if (dot3(icoVerts[i], icoVerts[j]) > 0.4) {
        neighbors[i].push(j);
        neighbors[j].push(i);
      }
    }
  }

  const vertices: Vec3[] = [];
  const edgePointMap = new Map<string, number>();
  const getEdgePoint = (i: number, j: number): number => {
    const key = `${i}_${j}`;
    const existing = edgePointMap.get(key);
    if (existing !== undefined) return existing;
    const vi = icoVerts[i];
    const vj = icoVerts[j];
    const pt = norm3({
      x: 2 * vi.x + vj.x,
      y: 2 * vi.y + vj.y,
      z: 2 * vi.z + vj.z,
    });
    const idx = vertices.length;
    vertices.push(pt);
    edgePointMap.set(key, idx);
    return idx;
  };

  const sortCyclic = (indices: number[], normal: Vec3): number[] => {
    const ref = norm3(sub3(vertices[indices[0]], normal));
    const t = norm3(cross3(normal, ref));
    const b = norm3(cross3(normal, t));
    return [...indices].sort((a, bIdx) => {
      const angA = Math.atan2(dot3(vertices[a], b), dot3(vertices[a], t));
      const angB = Math.atan2(dot3(vertices[bIdx], b), dot3(vertices[bIdx], t));
      return angA - angB;
    });
  };

  const rawFaces: { indices: number[]; isPentagon: boolean }[] = [];
  for (let i = 0; i < icoVerts.length; i++) {
    const pts = neighbors[i].map((j) => getEdgePoint(i, j));
    rawFaces.push({ indices: sortCyclic(pts, icoVerts[i]), isPentagon: true });
  }
  for (let i = 0; i < icoVerts.length; i++) {
    for (const j of neighbors[i]) {
      if (j <= i) continue;
      for (const k of neighbors[i]) {
        if (k <= j) continue;
        if (dot3(icoVerts[j], icoVerts[k]) > 0.4) {
          const faceNormal = norm3({
            x: icoVerts[i].x + icoVerts[j].x + icoVerts[k].x,
            y: icoVerts[i].y + icoVerts[j].y + icoVerts[k].y,
            z: icoVerts[i].z + icoVerts[j].z + icoVerts[k].z,
          });
          const pts = [
            getEdgePoint(i, j),
            getEdgePoint(j, i),
            getEdgePoint(j, k),
            getEdgePoint(k, j),
            getEdgePoint(k, i),
            getEdgePoint(i, k),
          ];
          rawFaces.push({ indices: sortCyclic(pts, faceNormal), isPentagon: false });
        }
      }
    }
  }

  const rotated = vertices.map((v) => rotateEuler3(v, rx, ry, rz));
  const R = 88;
  const CX = 100;
  const CY = 100;
  const lightDir = norm3({ x: -0.45, y: -0.5, z: 0.74 });

  const panels: PuzzlePanel[] = [];
  rawFaces.forEach((face, idx) => {
    let zSum = 0;
    let xSum = 0;
    let ySum = 0;
    for (const vIdx of face.indices) {
      const rv = rotated[vIdx];
      xSum += rv.x;
      ySum += rv.y;
      zSum += rv.z;
    }
    const count = face.indices.length;
    const avgZ = zSum / count;
    if (avgZ <= -0.14) return;

    const normal = norm3({ x: xSum / count, y: ySum / count, z: avgZ });
    const shade = Math.max(0.25, Math.min(1, dot3(normal, lightDir) * 0.65 + 0.45));

    const pts2d = face.indices.map((vIdx) => ({
      x: Number((CX + rotated[vIdx].x * R).toFixed(2)),
      y: Number((CY + rotated[vIdx].y * R).toFixed(2)),
    }));
    const centX = pts2d.reduce((acc, p) => acc + p.x, 0) / count;
    const centY = pts2d.reduce((acc, p) => acc + p.y, 0) / count;

    const offX = centX - CX;
    const offY = centY - CY;
    const dist = Math.hypot(offX, offY);
    const dirX = dist > 6 ? offX / dist : -0.35;
    const dirY = dist > 6 ? offY / dist : -0.94;
    const perpX = -dirY;
    const perpY = dirX;
    const sign = idx % 2 === 0 ? 1 : -1;
    const spread = 124 + (idx % 4) * 22;

    panels.push({
      id: `panel-${idx}`,
      points: pts2d.map((p) => `${p.x},${p.y}`).join(" "),
      isPentagon: face.isPentagon,
      avgZ,
      shade,
      startX: Math.round(dirX * spread),
      startY: Math.round(dirY * spread),
      arcX: Math.round(perpX * sign * 28),
      arcY: Math.round(perpY * sign * 28),
      startRot: sign * (18 + (idx % 4) * 7),
      delayMs: 140 + (panels.length % 7) * 28,
    });
  });

  panels.sort((a, b) => a.avgZ - b.avgZ);
  return panels;
}

const SYNTHETIC_FALLBACK_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

function buildFallbackSnapshots(vwW: number, vwH: number): SnapshotTile[] {
  const cx = vwW / 2;
  const cy = vwH / 2;
  return SYNTHETIC_FALLBACK_ANGLES.map((deg, idx) => {
    const rad = (deg * Math.PI) / 180;
    const rx = Math.round(Math.min(vwW * 0.34, 240));
    const ry = Math.round(Math.min(vwH * 0.3, 180));
    const w = 132;
    const h = 44;
    const left = Math.round(cx + Math.cos(rad) * rx - w / 2);
    const top = Math.round(cy + Math.sin(rad) * ry - h / 2);
    const dx = Math.round(cx - (left + w / 2));
    const dy = Math.round(cy - (top + h / 2));
    const dist = Math.hypot(dx, dy) || 1;
    const sign = idx % 2 === 0 ? 1 : -1;
    return {
      id: `fallback-${idx}`,
      left,
      top,
      width: w,
      height: h,
      dx,
      dy,
      arcX: Math.round((-dy / dist) * sign * 42),
      arcY: Math.round((dx / dist) * sign * 42),
      rotDeg: sign * (16 + (idx % 3) * 8),
      delayMs: (idx % 4) * 32,
      durationMs: 560,
      bg: idx % 2 === 0 ? "rgba(15, 23, 42, 0.9)" : "rgba(16, 185, 129, 0.16)",
      borderColor: "rgba(255, 255, 255, 0.18)",
      borderRadius: "12px",
      label: "",
    };
  });
}

/**
 * Snapshots visible buttons, cards, and form controls on the entry screen
 * without mutating the underlying DOM, computing curved flight vectors to (50vw, 50vh).
 */
export function captureVisibleEntrySnapshots(): SnapshotTile[] {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return [];
  }
  const vwW = window.innerWidth || 1280;
  const vwH = window.innerHeight || 720;
  const cx = vwW / 2;
  const cy = vwH / 2;

  const selectors = [
    '[role="dialog"] button',
    '[role="dialog"] input',
    '[role="dialog"] select',
    '[role="dialog"] .rounded-xl',
    '[data-fx-hero="true"] button',
    '[data-fx-hero="true"] input',
    '[data-fx-hero="true"] select',
    '[data-fx-hero="true"] a',
    '[data-testid="hero-left-col"]',
    '[data-testid="hero-right-col"]',
  ].join(", ");

  const candidates = Array.from(document.querySelectorAll<HTMLElement>(selectors));
  const picked: SnapshotTile[] = [];
  const centers: Array<{ x: number; y: number }> = [];

  for (const el of candidates) {
    if (picked.length >= 14) break;
    if (typeof el.getBoundingClientRect !== "function") continue;
    const rect = el.getBoundingClientRect();
    if (rect.width < 28 || rect.height < 22) continue;
    if (rect.bottom <= 0 || rect.top >= vwH || rect.right <= 0 || rect.left >= vwW) continue;
    // Skip oversized whole-screen wrappers
    if (rect.width > vwW * 0.9 && rect.height > vwH * 0.75) continue;

    if (typeof window.getComputedStyle === "function") {
      const cs = window.getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity || "1") < 0.05) {
        continue;
      }
    }

    const elemCx = rect.left + rect.width / 2;
    const elemCy = rect.top + rect.height / 2;
    const isDuplicateCenter = centers.some(
      (c) => Math.hypot(c.x - elemCx, c.y - elemCy) < 18
    );
    if (isDuplicateCenter) continue;
    centers.push({ x: elemCx, y: elemCy });

    let bg = "rgba(15, 23, 42, 0.88)";
    let borderColor = "rgba(255, 255, 255, 0.16)";
    let borderRadius = "12px";
    if (typeof window.getComputedStyle === "function") {
      const cs = window.getComputedStyle(el);
      if (cs.backgroundColor && cs.backgroundColor !== "rgba(0, 0, 0, 0)" && cs.backgroundColor !== "transparent") {
        bg = cs.backgroundColor;
      }
      if (cs.borderColor) {
        borderColor = cs.borderColor;
      }
      if (cs.borderRadius && cs.borderRadius !== "0px") {
        borderRadius = cs.borderRadius;
      }
    }

    const rawText = (el.innerText || el.getAttribute("aria-label") || (el as HTMLInputElement).placeholder || "")
      .replace(/\s+/g, " ")
      .trim();
    const label = rawText.length > 22 ? `${rawText.slice(0, 21)}…` : rawText;

    const dx = Math.round(cx - elemCx);
    const dy = Math.round(cy - elemCy);
    const dist = Math.hypot(dx, dy) || 1;
    const sign = picked.length % 2 === 0 ? 1 : -1;
    const curve = Math.min(68, Math.max(28, dist * 0.16));

    picked.push({
      id: `snap-${picked.length}`,
      left: Math.round(rect.left),
      top: Math.round(rect.top),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
      dx,
      dy,
      arcX: Math.round((-dy / dist) * sign * curve),
      arcY: Math.round((dx / dist) * sign * curve),
      rotDeg: sign * (12 + (picked.length % 4) * 7),
      delayMs: (picked.length % 5) * 32,
      durationMs: 560,
      bg,
      borderColor,
      borderRadius,
      label,
    });
  }

  return picked.length >= 4 ? picked : buildFallbackSnapshots(vwW, vwH);
}

/**
 * Triggers the football puzzle-assembly entry transition (or the ~150ms
 * reduced-motion crossfade) and routes to `targetPath` (default `/squad`).
 */
export function triggerTeamEntryFootballTransition(
  options: TeamEntryTransitionOptions
): void {
  const targetPath = options.targetPath || "/squad";

  if (typeof window === "undefined") {
    options.onBeforeNavigate?.();
    options.onNavigate(targetPath);
    return;
  }

  // Prevent double-submit if already playing
  if (transitionActiveFlag) {
    return;
  }

  const reducedMotion = prefersReducedMotionNow();
  const snapshots = reducedMotion ? [] : captureVisibleEntrySnapshots();

  if (registeredListener) {
    setTransitionActiveFlag(true);
    registeredListener({
      targetPath,
      onNavigate: options.onNavigate,
      onBeforeNavigate: options.onBeforeNavigate,
      snapshots,
      reducedMotion,
    });
    return;
  }

  // Fallback when portal host is not mounted (e.g. isolated modal tests):
  // still respect reduced-motion quick crossfade timing or immediate route.
  if (reducedMotion) {
    setTransitionActiveFlag(true);
    window.setTimeout(() => {
      options.onBeforeNavigate?.();
      options.onNavigate(targetPath);
      setTransitionActiveFlag(false);
    }, ENTRY_TRANSITION_TIMINGS.reducedFadeMs);
    return;
  }

  options.onBeforeNavigate?.();
  options.onNavigate(targetPath);
}

export function TeamEntryFootballTransition() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [hostState, setHostState] = useState<TransitionHostState>({
    phase: "idle",
    snapshots: [],
    flashActive: false,
    isReduced: false,
  });

  const controllerRef = useRef<TeamEntryTransitionController | null>(null);
  const puzzlePanels = useMemo(() => generateTelstarPuzzlePanels(), []);

  useEffect(() => {
    setMounted(true);
    const controller = createTeamEntryTransitionController(setHostState);
    controllerRef.current = controller;

    const handleStart: TransitionListener = (payload) => {
      controller.start(payload);
    };

    registeredListener = handleStart;
    return () => {
      if (registeredListener === handleStart) {
        registeredListener = null;
      }
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  // Dissolve whiteout once /squad is mounted
  useEffect(() => {
    controllerRef.current?.notifyPathname(pathname);
  }, [pathname, hostState.phase]);

  const { phase, snapshots, flashActive, isReduced } = hostState;
  if (!mounted || typeof document === "undefined" || phase === "idle") {
    return null;
  }

  const isRevealing = phase === "revealing" || phase === "reduced_out";

  const content = (
    <div
      data-testid="team-entry-football-transition"
      data-phase={phase}
      aria-hidden="true"
      className={`fixed inset-0 z-[9999] overflow-hidden select-none ${
        isRevealing ? "pointer-events-none" : "pointer-events-auto"
      }`}
    >
      {isReduced ? (
        <div
          data-testid="team-entry-reduced-veil"
          className={`absolute inset-0 bg-background/95 ${
            phase === "reduced_in"
              ? "team-entry-reduced-in"
              : phase === "reduced_out"
                ? "team-entry-reduced-out"
                : "opacity-100"
          }`}
        />
      ) : (
        <>
          {/* Restrained backdrop scrim keeping underlying DOM undisturbed */}
          {(phase === "assembling" || phase === "shooting") && (
            <div className="absolute inset-0 bg-[#050911]/85 team-entry-scrim-in" />
          )}

          {/* Phase 1: Detached entry screen UI snapshots flying along curved trajectories */}
          {phase === "assembling" &&
            snapshots.map((tile) => (
              <div
                key={tile.id}
                className="fixed flex items-center justify-center px-3 overflow-hidden border team-entry-tile-fly will-change-transform"
                style={
                  {
                    left: `${tile.left}px`,
                    top: `${tile.top}px`,
                    width: `${tile.width}px`,
                    height: `${tile.height}px`,
                    backgroundColor: tile.bg,
                    borderColor: tile.borderColor,
                    borderRadius: tile.borderRadius,
                    "--tile-dx": `${tile.dx}px`,
                    "--tile-dy": `${tile.dy}px`,
                    "--tile-arc-x": `${tile.arcX}px`,
                    "--tile-arc-y": `${tile.arcY}px`,
                    "--tile-rot": `${tile.rotDeg}deg`,
                    animationDuration: `${tile.durationMs}ms`,
                    animationDelay: `${tile.delayMs}ms`,
                  } as React.CSSProperties
                }
              >
                {tile.label && (
                  <span className="text-xs font-semibold text-white/80 truncate pointer-events-none">
                    {tile.label}
                  </span>
                )}
              </div>
            ))}

          {/* Phase 1 -> 2: Center SVG Football Puzzle Assembly & Launch */}
          {(phase === "assembling" || phase === "shooting") && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div
                className={`relative w-[176px] h-[176px] will-change-transform ${
                  phase === "shooting" ? "team-entry-ball-shoot" : ""
                }`}
              >
                <svg
                  viewBox="0 0 200 200"
                  className="w-full h-full overflow-visible drop-shadow-[0_18px_36px_rgba(0,0,0,0.6)]"
                  shapeRendering="geometricPrecision"
                >
                  <defs>
                    <radialGradient id="teft-sphere-shade" cx="34%" cy="28%" r="72%">
                      <stop offset="0%" stopColor="rgba(255,255,255,0.38)" />
                      <stop offset="48%" stopColor="rgba(255,255,255,0.02)" />
                      <stop offset="82%" stopColor="rgba(15,23,42,0.22)" />
                      <stop offset="100%" stopColor="rgba(2,6,23,0.58)" />
                    </radialGradient>
                    <radialGradient id="teft-rim-base" cx="38%" cy="32%" r="68%">
                      <stop offset="0%" stopColor="#f8fafc" />
                      <stop offset="70%" stopColor="#cbd5e1" />
                      <stop offset="100%" stopColor="#475569" />
                    </radialGradient>
                  </defs>

                  {/* Base sphere surface fades in as panels interlock */}
                  <circle
                    cx="100"
                    cy="100"
                    r="88"
                    fill="url(#teft-rim-base)"
                    className={phase === "assembling" ? "team-entry-core-lock" : "opacity-100"}
                  />

                  {/* Interlocking polygonal football puzzle pieces */}
                  {puzzlePanels.map((panel) => {
                    const hexTone = Math.round(226 + panel.shade * 29);
                    const pentTone = Math.round(14 + panel.shade * 22);
                    const fill = panel.isPentagon
                      ? `rgb(${pentTone}, ${pentTone + 4}, ${pentTone + 12})`
                      : `rgb(${hexTone}, ${Math.min(255, hexTone + 3)}, ${Math.min(255, hexTone + 8)})`;

                    return (
                      <g
                        key={panel.id}
                        className={
                          phase === "assembling" ? "team-entry-panel-assemble" : undefined
                        }
                        style={
                          phase === "assembling"
                            ? ({
                                transformOrigin: "100px 100px",
                                "--panel-sx": `${panel.startX}px`,
                                "--panel-sy": `${panel.startY}px`,
                                "--panel-ax": `${panel.arcX}px`,
                                "--panel-ay": `${panel.arcY}px`,
                                "--panel-rot": `${panel.startRot}deg`,
                                animationDelay: `${panel.delayMs}ms`,
                              } as React.CSSProperties)
                            : undefined
                        }
                      >
                        <polygon
                          points={panel.points}
                          fill={fill}
                          stroke={panel.isPentagon ? "#0f172a" : "#94a3b8"}
                          strokeWidth={panel.isPentagon ? "1.6" : "1.3"}
                          strokeLinejoin="round"
                        />
                      </g>
                    );
                  })}

                  {/* Crisp 3D spherical lighting + seam highlight on anticipation beat */}
                  <circle
                    cx="100"
                    cy="100"
                    r="88"
                    fill="url(#teft-sphere-shade)"
                    stroke="#0f172a"
                    strokeWidth="2.2"
                    className={phase === "assembling" ? "team-entry-core-lock" : "opacity-100"}
                  />

                  {/* Crisp seam highlight flash during anticipation beat */}
                  {phase === "shooting" && (
                    <circle
                      cx="100"
                      cy="100"
                      r="87"
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="2.5"
                      className="team-entry-seam-pulse"
                    />
                  )}
                </svg>
              </div>
            </div>
          )}

          {/* Phase 3: Clean radial whiteout flash & smooth reveal */}
          {(flashActive || phase === "navigating" || phase === "revealing") && (
            <div
              data-testid="team-entry-whiteout"
              className={`absolute inset-0 will-change-[opacity,transform] ${
                phase === "revealing"
                  ? "team-entry-flash-out"
                  : phase === "navigating"
                    ? "opacity-100"
                    : "team-entry-flash-in"
              }`}
              style={{
                background:
                  "radial-gradient(circle at 50% 50%, #ffffff 0%, #ffffff 72%, #f8fafc 100%)",
              }}
            />
          )}
        </>
      )}
    </div>
  );

  return createPortal(content, document.body);
}
