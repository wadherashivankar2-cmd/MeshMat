"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";

export interface TeamEntryTransitionOptions {
  targetPath?: string;
  onNavigate: (path: string) => void;
  onBeforeNavigate?: () => void;
}

export const BALL_SIZE_PX = 184;
const SVG_VIEWBOX_SIZE = 200;
const BALL_SCALE = BALL_SIZE_PX / SVG_VIEWBOX_SIZE;

export interface PuzzlePanel {
  id: string;
  points: string;
  isPentagon: boolean;
  avgZ: number;
  shade: number;
  fillRgb: string;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  centX: number;
  centY: number;
  centerAngle: number;
  startClipPath: string;
  targetClipPath: string;
  startX: number;
  startY: number;
  arcX: number;
  arcY: number;
  startRot: number;
  delayMs: number;
}

export interface SnapshotTile {
  id: string;
  left: number;
  top: number;
  width: number;
  height: number;
  ballRelLeft: number;
  ballRelTop: number;
  dx: number;
  dy: number;
  arcX: number;
  arcY: number;
  scaleX: number;
  scaleY: number;
  rotDeg: number;
  delayMs: number;
  durationMs: number;
  startClipPath: string;
  targetClipPath: string;
  panelId: string;
  isPentagon: boolean;
  panelFill: string;
  panelLeft: number;
  panelTop: number;
  panelWidth: number;
  panelHeight: number;
  bg: string;
  backgroundImage: string;
  color: string;
  borderColor: string;
  borderRadius: string;
  boxShadow: string;
  label: string;
  isSecondaryShard?: boolean;
  clonedNode?: HTMLElement | null;
}

export const ENTRY_TRANSITION_TIMINGS = {
  phase1AssembleMs: 900,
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

let registeredListener: TransitionListener | null = null;
let transitionActiveFlag = false;
const activeSubscribers = new Set<(active: boolean) => void>();
const hiddenOriginals = new Set<HTMLElement>();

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

export function subscribeTeamEntryTransitionActive(
  cb: (active: boolean) => void
): () => void {
  activeSubscribers.add(cb);
  return () => {
    activeSubscribers.delete(cb);
  };
}

export function registerTeamEntryTransitionHostForTest(
  listener: TransitionListener | null
): void {
  registeredListener = listener;
}

/**
 * Hides original underlying elements via root attribute + per-element marker
 * so zero ghost duplicates or leftover chrome remain behind the overlay.
 */
export function markOriginalElementsAssembling(
  elements: HTMLElement[]
): void {
  if (typeof document === "undefined") return;
  if (
    document.documentElement &&
    typeof document.documentElement.setAttribute === "function"
  ) {
    document.documentElement.setAttribute("data-team-entry-assembling", "true");
  }
  for (let i = 0; i < elements.length; i++) {
    const el = elements[i];
    if (el && typeof el.setAttribute === "function") {
      el.setAttribute("data-team-entry-hidden", "true");
      hiddenOriginals.add(el);
    }
  }
}

/**
 * Restores all hidden underlying elements and removes root assembly markers.
 */
export function restoreOriginalElements(): void {
  if (typeof document !== "undefined") {
    if (
      document.documentElement &&
      typeof document.documentElement.removeAttribute === "function"
    ) {
      document.documentElement.removeAttribute("data-team-entry-assembling");
    }
    if (typeof document.querySelectorAll === "function") {
      const stale = document.querySelectorAll<HTMLElement>(
        "[data-team-entry-hidden], [data-team-entry-captured]"
      );
      stale.forEach((el) => {
        el.removeAttribute("data-team-entry-hidden");
        el.removeAttribute("data-team-entry-captured");
      });
    }
  }
  hiddenOriginals.forEach((el) => {
    if (el && typeof el.removeAttribute === "function") {
      el.removeAttribute("data-team-entry-hidden");
      el.removeAttribute("data-team-entry-captured");
    }
  });
  hiddenOriginals.clear();
}

export function prefersReducedMotionNow(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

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
    if (
      rafId !== null &&
      typeof window !== "undefined" &&
      typeof window.cancelAnimationFrame === "function"
    ) {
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
    restoreOriginalElements();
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
      restoreOriginalElements();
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
        ENTRY_TRANSITION_TIMINGS.phase2TotalMs -
        ENTRY_TRANSITION_TIMINGS.flashLeadMs;
      addTimer(() => {
        flashActive = true;
        emit();
      }, flashDelay);

      addTimer(() => {
        phase = "navigating";
        restoreOriginalElements();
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
      if (
        typeof window !== "undefined" &&
        typeof window.requestAnimationFrame === "function"
      ) {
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
    restoreOriginalElements();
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

const RECT_START_CLIP_5 =
  "polygon(0% 0%, 100% 0%, 100% 50%, 100% 100%, 0% 100%)";
const RECT_START_CLIP_6 =
  "polygon(0% 0%, 50% 0%, 100% 0%, 100% 100%, 50% 100%, 0% 100%)";

/**
 * Generates interlocking hexagonal & pentagonal SVG puzzle panels from a
 * true 3D truncated icosahedron projected onto a 200x200 viewBox (radius 88),
 * including normalized local polygon clip-paths for physical UI morphing.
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
          rawFaces.push({
            indices: sortCyclic(pts, faceNormal),
            isPentagon: false,
          });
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

    const xs = pts2d.map((p) => p.x);
    const ys = pts2d.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanX = Math.max(4, maxX - minX);
    const spanY = Math.max(4, maxY - minY);

    const centX = pts2d.reduce((acc, p) => acc + p.x, 0) / count;
    const centY = pts2d.reduce((acc, p) => acc + p.y, 0) / count;

    // Order polygon vertices clockwise starting from top-leftmost vertex
    // so rectangle -> polygon CSS clip-path morphs smoothly without twisting.
    const orderedPts = [...pts2d].sort((a, b) => {
      const angA = Math.atan2(a.y - centY, a.x - centX);
      const angB = Math.atan2(b.y - centY, b.x - centX);
      return angA - angB;
    });
    let topLeftIdx = 0;
    let bestScore = Infinity;
    for (let i = 0; i < orderedPts.length; i++) {
      const score = orderedPts[i].x + orderedPts[i].y;
      if (score < bestScore) {
        bestScore = score;
        topLeftIdx = i;
      }
    }
    const rotatedPts = [
      ...orderedPts.slice(topLeftIdx),
      ...orderedPts.slice(0, topLeftIdx),
    ];

    const clipPairs = rotatedPts.map((p) => {
      const px = (((p.x - minX) / spanX) * 100).toFixed(1);
      const py = (((p.y - minY) / spanY) * 100).toFixed(1);
      return `${px}% ${py}%`;
    });
    const targetClipPath = `polygon(${clipPairs.join(", ")})`;
    const startClipPath = face.isPentagon ? RECT_START_CLIP_5 : RECT_START_CLIP_6;

    const hexTone = Math.round(224 + shade * 31);
    const pentTone = Math.round(14 + shade * 24);
    const fillRgb = face.isPentagon
      ? `rgb(${pentTone}, ${pentTone + 4}, ${pentTone + 12})`
      : `rgb(${hexTone}, ${Math.min(255, hexTone + 3)}, ${Math.min(255, hexTone + 8)})`;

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
      fillRgb,
      minX,
      minY,
      maxX,
      maxY,
      centX,
      centY,
      centerAngle: Math.atan2(offY, offX),
      startClipPath,
      targetClipPath,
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

interface RawCapturedElement {
  el: HTMLElement;
  left: number;
  top: number;
  width: number;
  height: number;
  elemCx: number;
  elemCy: number;
  angle: number;
  bg: string;
  backgroundImage: string;
  color: string;
  borderColor: string;
  borderRadius: string;
  boxShadow: string;
  label: string;
  area: number;
}

function sanitizeClonedSubtree(
  origNode: HTMLElement,
  cloneNode: HTMLElement,
  capturedSet: Set<HTMLElement>
): void {
  if (typeof cloneNode.removeAttribute === "function") {
    cloneNode.removeAttribute("id");
    cloneNode.removeAttribute("name");
    cloneNode.removeAttribute("autofocus");
    cloneNode.setAttribute("aria-hidden", "true");
  }
  if (cloneNode.style) {
    cloneNode.style.pointerEvents = "none";
    cloneNode.style.margin = "0";
  }

  // Handle canvas bitmap snapshot if present
  if (
    origNode.tagName === "CANVAS" &&
    cloneNode.tagName === "CANVAS" &&
    typeof (origNode as HTMLCanvasElement).toDataURL === "function"
  ) {
    try {
      const dataUrl = (origNode as HTMLCanvasElement).toDataURL("image/png");
      if (dataUrl && dataUrl !== "data:," && cloneNode.parentElement) {
        const img = document.createElement("img");
        img.src = dataUrl;
        img.alt = "";
        img.className = cloneNode.className;
        img.style.width = "100%";
        img.style.height = "100%";
        img.style.objectFit = "contain";
        img.style.pointerEvents = "none";
        cloneNode.replaceWith(img);
        return;
      }
    } catch {
      // fallback if canvas cannot be read
    }
  }

  const origChildren = Array.from(origNode.children || []) as HTMLElement[];
  const cloneChildren = Array.from(cloneNode.children || []) as HTMLElement[];
  for (let i = 0; i < origChildren.length && i < cloneChildren.length; i++) {
    const oc = origChildren[i];
    const cc = cloneChildren[i];
    if (capturedSet.has(oc)) {
      // Hide nested captured child inside parent clone so leaf moves independently with zero ghost duplicate
      if (cc.style) {
        cc.style.visibility = "hidden";
      }
    } else {
      sanitizeClonedSubtree(oc, cc, capturedSet);
    }
  }
}

function buildClonedVisualNode(
  origEl: HTMLElement,
  capturedSet: Set<HTMLElement>
): HTMLElement | null {
  if (
    typeof document === "undefined" ||
    typeof origEl.cloneNode !== "function" ||
    typeof document.createElement !== "function"
  ) {
    return null;
  }
  try {
    const clone = origEl.cloneNode(true) as HTMLElement;
    sanitizeClonedSubtree(origEl, clone, capturedSet);
    clone.style.width = "100%";
    clone.style.height = "100%";
    clone.style.boxSizing = "border-box";
    return clone;
  } catch {
    return null;
  }
}

function createTileFromRaw(
  raw: RawCapturedElement,
  panel: PuzzlePanel,
  idx: number,
  vwW: number,
  vwH: number,
  clonedNode: HTMLElement | null,
  isSecondaryShard = false
): SnapshotTile {
  const ballLeft = vwW / 2 - BALL_SIZE_PX / 2;
  const ballTop = vwH / 2 - BALL_SIZE_PX / 2;

  const panelLeft = panel.minX * BALL_SCALE;
  const panelTop = panel.minY * BALL_SCALE;
  const panelWidth = Math.max(12, (panel.maxX - panel.minX) * BALL_SCALE);
  const panelHeight = Math.max(12, (panel.maxY - panel.minY) * BALL_SCALE);

  const panelCenterX = panelLeft + panelWidth / 2;
  const panelCenterY = panelTop + panelHeight / 2;

  const ballRelLeft = raw.left - ballLeft;
  const ballRelTop = raw.top - ballTop;
  const startCenterX = ballRelLeft + raw.width / 2;
  const startCenterY = ballRelTop + raw.height / 2;

  const dx = Math.round(panelCenterX - startCenterX);
  const dy = Math.round(panelCenterY - startCenterY);
  const dist = Math.hypot(dx, dy) || 1;
  const sign = idx % 2 === 0 ? 1 : -1;
  const curve = Math.min(72, Math.max(24, dist * 0.17));

  const scaleX = Number((panelWidth / Math.max(16, raw.width)).toFixed(4));
  const scaleY = Number((panelHeight / Math.max(16, raw.height)).toFixed(4));

  return {
    id: isSecondaryShard ? `shard-${idx}-${panel.id}` : `snap-${idx}`,
    left: raw.left,
    top: raw.top,
    width: raw.width,
    height: raw.height,
    ballRelLeft: Math.round(ballRelLeft),
    ballRelTop: Math.round(ballRelTop),
    dx,
    dy,
    arcX: Math.round((-dy / dist) * sign * curve),
    arcY: Math.round((dx / dist) * sign * curve),
    scaleX,
    scaleY,
    rotDeg: sign * (14 + (idx % 4) * 8),
    delayMs: isSecondaryShard ? 60 + (idx % 5) * 32 : (idx % 6) * 28,
    durationMs: isSecondaryShard ? 740 : 760,
    startClipPath: panel.startClipPath,
    targetClipPath: panel.targetClipPath,
    panelId: panel.id,
    isPentagon: panel.isPentagon,
    panelFill: panel.fillRgb,
    panelLeft,
    panelTop,
    panelWidth,
    panelHeight,
    bg: raw.bg,
    backgroundImage: raw.backgroundImage,
    color: raw.color,
    borderColor: raw.borderColor,
    borderRadius: raw.borderRadius,
    boxShadow: raw.boxShadow,
    label: raw.label,
    isSecondaryShard,
    clonedNode,
  };
}

function buildFallbackSnapshots(
  vwW: number,
  vwH: number,
  panels: PuzzlePanel[]
): SnapshotTile[] {
  const cx = vwW / 2;
  const cy = vwH / 2;
  return panels.map((panel, idx) => {
    const angle = panel.centerAngle;
    const rx = Math.round(Math.min(vwW * 0.36, 280));
    const ry = Math.round(Math.min(vwH * 0.32, 200));
    const w = 132;
    const h = 44;
    const left = Math.round(cx + Math.cos(angle) * rx - w / 2);
    const top = Math.round(cy + Math.sin(angle) * ry - h / 2);
    const raw: RawCapturedElement = {
      el: null as unknown as HTMLElement,
      left,
      top,
      width: w,
      height: h,
      elemCx: left + w / 2,
      elemCy: top + h / 2,
      angle,
      bg: panel.isPentagon ? "rgba(15, 23, 42, 0.92)" : "rgba(241, 245, 249, 0.92)",
      backgroundImage: "none",
      color: panel.isPentagon ? "#f8fafc" : "#0f172a",
      borderColor: "rgba(255, 255, 255, 0.22)",
      borderRadius: "12px",
      boxShadow: "0 8px 20px rgba(0, 0, 0, 0.3)",
      label: "",
      area: w * h,
    };
    return createTileFromRaw(raw, panel, idx, vwW, vwH, null, false);
  });
}

function assignRawElementsToPanels(
  rawList: RawCapturedElement[],
  panels: PuzzlePanel[],
  vwW: number,
  vwH: number
): SnapshotTile[] {
  if (rawList.length === 0) {
    return buildFallbackSnapshots(vwW, vwH, panels);
  }

  const capturedSet = new Set<HTMLElement>(
    rawList.map((r) => r.el).filter(Boolean)
  );

  // Sort both snapshots and panels by polar angle so centripetal convergence never tangles
  const sortedRaw = [...rawList].sort((a, b) => a.angle - b.angle);
  const sortedPanels = [...panels].sort((a, b) => a.centerAngle - b.centerAngle);

  const tiles: SnapshotTile[] = [];
  const assignedPanelIds = new Set<string>();

  if (sortedRaw.length >= sortedPanels.length) {
    sortedRaw.forEach((raw, idx) => {
      const panelIdx =
        idx < sortedPanels.length
          ? idx
          : idx % sortedPanels.length;
      const panel = sortedPanels[panelIdx];
      assignedPanelIds.add(panel.id);
      const clone = raw.el ? buildClonedVisualNode(raw.el, capturedSet) : null;
      tiles.push(
        createTileFromRaw(
          raw,
          panel,
          idx,
          vwW,
          vwH,
          clone,
          idx >= sortedPanels.length
        )
      );
    });
  } else {
    // Map each captured UI control to its closest-angle panel slot first
    const available = [...sortedPanels];
    sortedRaw.forEach((raw, idx) => {
      let bestIdx = 0;
      let bestDiff = Infinity;
      for (let i = 0; i < available.length; i++) {
        let diff = Math.abs(available[i].centerAngle - raw.angle);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff < bestDiff) {
          bestDiff = diff;
          bestIdx = i;
        }
      }
      const [panel] = available.splice(bestIdx, 1);
      assignedPanelIds.add(panel.id);
      const clone = raw.el ? buildClonedVisualNode(raw.el, capturedSet) : null;
      tiles.push(createTileFromRaw(raw, panel, idx, vwW, vwH, clone, false));
    });

    // Spawn secondary morph shards from largest captured controls for any remaining sphere panels
    const byArea = [...sortedRaw].sort((a, b) => b.area - a.area);
    let shardIdx = sortedRaw.length;
    for (const panel of sortedPanels) {
      if (assignedPanelIds.has(panel.id)) continue;
      const sourceRaw = byArea[shardIdx % byArea.length];
      tiles.push(
        createTileFromRaw(sourceRaw, panel, shardIdx, vwW, vwH, null, true)
      );
      shardIdx++;
    }
  }

  return tiles;
}

const FULL_SCREEN_CAPTURE_SELECTORS = [
  // Header, navigation, toolbars & badges
  "header a",
  "header button",
  'header [role="button"]',
  "nav a",
  "nav button",
  '[data-testid="header-team-badge"]',
  // Active modal cards, headings & form controls
  '[role="dialog"] button',
  '[role="dialog"] input',
  '[role="dialog"] select',
  '[role="dialog"] a',
  '[role="dialog"] h2',
  '[role="dialog"] .rounded-xl',
  // Main / entry screen interactive buttons, inputs, headings, badges & visual panels
  "main button",
  "main a",
  "main input",
  "main select",
  "main h1",
  "main p",
  '[data-testid="hero-football"]',
  '[data-testid="hero-side-panel"]',
  '[data-testid="home-pitch-progress-pill"]',
  "footer a",
].join(", ");

const LEAF_PRIORITY_TAGS = new Set(["BUTTON", "A", "INPUT", "SELECT", "H1", "H2"]);

export interface CapturedEntryResult {
  snapshots: SnapshotTile[];
  elements: HTMLElement[];
}

/**
 * Captures all visible on-screen UI elements (header/nav, toolbar, buttons,
 * inputs, badges, cards, modal controls) and deterministically maps each one
 * onto a target hexagonal/pentagonal football panel slot.
 */
export function captureVisibleEntrySnapshotsWithElements(
  panels: PuzzlePanel[] = generateTelstarPuzzlePanels()
): CapturedEntryResult {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return { snapshots: [], elements: [] };
  }
  const vwW = window.innerWidth || 1280;
  const vwH = window.innerHeight || 720;
  const cx = vwW / 2;
  const cy = vwH / 2;

  const candidates = Array.from(
    document.querySelectorAll<HTMLElement>(FULL_SCREEN_CAPTURE_SELECTORS)
  );

  const seenRefs = new Set<HTMLElement>();
  const accepted: RawCapturedElement[] = [];

  // Process leaf controls first, and smaller/inner cards before larger outer wrappers
  const orderedCandidates = [...candidates].sort((a, b) => {
    const aLeaf = LEAF_PRIORITY_TAGS.has(a.tagName || "") ? 0 : 1;
    const bLeaf = LEAF_PRIORITY_TAGS.has(b.tagName || "") ? 0 : 1;
    if (aLeaf !== bLeaf) return aLeaf - bLeaf;
    const aRect = typeof a.getBoundingClientRect === "function" ? a.getBoundingClientRect() : null;
    const bRect = typeof b.getBoundingClientRect === "function" ? b.getBoundingClientRect() : null;
    const aArea = aRect ? aRect.width * aRect.height : 0;
    const bArea = bRect ? bRect.width * bRect.height : 0;
    return aArea - bArea;
  });

  for (const el of orderedCandidates) {
    if (accepted.length >= 28) break;
    if (!el || seenRefs.has(el)) continue;
    seenRefs.add(el);

    if (
      typeof el.closest === "function" &&
      el.closest('[data-testid="team-entry-football-transition"]')
    ) {
      continue;
    }
    if (typeof el.getBoundingClientRect !== "function") continue;

    const rect = el.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 18) continue;
    if (rect.bottom <= 0 || rect.top >= vwH || rect.right <= 0 || rect.left >= vwW) {
      continue;
    }
    // Skip oversized whole-screen wrappers
    if (rect.width > vwW * 0.85 && rect.height > vwH * 0.78) continue;

    if (typeof window.getComputedStyle === "function") {
      const cs = window.getComputedStyle(el);
      if (
        cs.display === "none" ||
        cs.visibility === "hidden" ||
        parseFloat(cs.opacity || "1") < 0.05
      ) {
        continue;
      }
    }

    const elemCx = rect.left + rect.width / 2;
    const elemCy = rect.top + rect.height / 2;
    const area = rect.width * rect.height;

    // Skip duplicate nested containers whose bounds closely mirror an already-captured child
    let isDuplicateNested = false;
    for (const existing of accepted) {
      const existingContainsEl =
        typeof existing.el?.contains === "function" && existing.el.contains(el);
      const elContainsExisting =
        typeof el.contains === "function" && el.contains(existing.el);

      if (existingContainsEl || elContainsExisting) {
        const minArea = Math.min(area, existing.area);
        const maxArea = Math.max(area, existing.area);
        const nearlySameBox = minArea / maxArea > 0.72;
        if (nearlySameBox) {
          isDuplicateNested = true;
          break;
        }
      }

      if (
        Math.hypot(existing.elemCx - elemCx, existing.elemCy - elemCy) < 12 &&
        Math.abs(existing.width - rect.width) < 14 &&
        Math.abs(existing.height - rect.height) < 14
      ) {
        isDuplicateNested = true;
        break;
      }
    }
    if (isDuplicateNested) continue;

    let bg = "rgba(15, 23, 42, 0.9)";
    let backgroundImage = "none";
    let color = "#f8fafc";
    let borderColor = "rgba(255, 255, 255, 0.16)";
    let borderRadius = "12px";
    let boxShadow = "none";

    if (typeof window.getComputedStyle === "function") {
      const cs = window.getComputedStyle(el);
      if (
        cs.backgroundColor &&
        cs.backgroundColor !== "rgba(0, 0, 0, 0)" &&
        cs.backgroundColor !== "transparent"
      ) {
        bg = cs.backgroundColor;
      }
      if (cs.backgroundImage && cs.backgroundImage !== "none") {
        backgroundImage = cs.backgroundImage;
      }
      if (cs.color) color = cs.color;
      if (cs.borderColor) borderColor = cs.borderColor;
      if (cs.borderRadius && cs.borderRadius !== "0px") {
        borderRadius = cs.borderRadius;
      }
      if (cs.boxShadow && cs.boxShadow !== "none") {
        boxShadow = cs.boxShadow;
      }
    }

    const rawText = (
      el.innerText ||
      el.getAttribute?.("aria-label") ||
      (el as HTMLInputElement).placeholder ||
      ""
    )
      .replace(/\s+/g, " ")
      .trim();
    const label = rawText.length > 24 ? `${rawText.slice(0, 23)}…` : rawText;

    accepted.push({
      el,
      left: Math.round(rect.left),
      top: Math.round(rect.top),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
      elemCx,
      elemCy,
      angle: Math.atan2(elemCy - cy, elemCx - cx),
      bg,
      backgroundImage,
      color,
      borderColor,
      borderRadius,
      boxShadow,
      label,
      area,
    });
  }

  return {
    snapshots: assignRawElementsToPanels(accepted, panels, vwW, vwH),
    elements: accepted.map((a) => a.el).filter(Boolean),
  };
}

export function captureVisibleEntrySnapshots(
  panels: PuzzlePanel[] = generateTelstarPuzzlePanels()
): SnapshotTile[] {
  return captureVisibleEntrySnapshotsWithElements(panels).snapshots;
}

/**
 * Triggers the full-screen UI-to-football puzzle-assembly entry transition
 * (or the ~150ms reduced-motion crossfade) and routes to `targetPath` (`/squad`).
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

  if (transitionActiveFlag) {
    return;
  }

  const reducedMotion = prefersReducedMotionNow();
  const captured = reducedMotion
    ? { snapshots: [], elements: [] }
    : captureVisibleEntrySnapshotsWithElements();

  if (registeredListener) {
    setTransitionActiveFlag(true);
    if (!reducedMotion) {
      markOriginalElementsAssembling(captured.elements);
    }
    registeredListener({
      targetPath,
      onNavigate: options.onNavigate,
      onBeforeNavigate: options.onBeforeNavigate,
      snapshots: captured.snapshots,
      reducedMotion,
    });
    return;
  }

  if (reducedMotion) {
    setTransitionActiveFlag(true);
    window.setTimeout(() => {
      options.onBeforeNavigate?.();
      options.onNavigate(targetPath);
      setTransitionActiveFlag(false);
    }, ENTRY_TRANSITION_TIMINGS.reducedFadeMs);
    return;
  }

  restoreOriginalElements();
  options.onBeforeNavigate?.();
  options.onNavigate(targetPath);
}

function ClonedSnapshotContent({
  node,
  label,
}: {
  node?: HTMLElement | null;
  label: string;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !node) return;
    host.replaceChildren(node);
    return () => {
      host.replaceChildren();
    };
  }, [node]);

  if (!node) {
    return (
      <div className="w-full h-full flex items-center justify-center px-2 overflow-hidden team-entry-clone-fade">
        {label && (
          <span className="text-xs font-semibold truncate pointer-events-none">
            {label}
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      className="w-full h-full overflow-hidden pointer-events-none team-entry-clone-fade"
    />
  );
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
          {/* Clean dark void scrim while underlying DOM is hidden */}
          {(phase === "assembling" || phase === "shooting") && (
            <div className="absolute inset-0 bg-[#050911] team-entry-scrim-in" />
          )}

          {/* Centered Football Sphere Container: morphed UI panels stay inside for shooting */}
          {(phase === "assembling" || phase === "shooting") && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div
                style={{ width: `${BALL_SIZE_PX}px`, height: `${BALL_SIZE_PX}px` }}
                className={`relative overflow-visible will-change-transform ${
                  phase === "shooting" ? "team-entry-ball-shoot" : ""
                }`}
              >
                {/* Crisp dark spherical core backing fades in as panels interlock */}
                <div
                  className={`absolute inset-[7px] rounded-full bg-[#0f172a] shadow-[0_22px_48px_rgba(0,0,0,0.65)] ${
                    phase === "assembling" ? "team-entry-core-lock" : "opacity-100"
                  }`}
                />

                {/* Every captured UI element flies in and physically morphs into its polygon panel */}
                {snapshots.map((tile) => (
                  <div
                    key={tile.id}
                    data-testid="team-entry-morph-piece"
                    data-panel-id={tile.panelId}
                    className={`absolute overflow-hidden will-change-[transform,clip-path,opacity] ${
                      phase === "assembling"
                        ? "team-entry-morph-to-panel"
                        : ""
                    }`}
                    style={
                      phase === "assembling"
                        ? ({
                            left: `${tile.ballRelLeft}px`,
                            top: `${tile.ballRelTop}px`,
                            width: `${tile.width}px`,
                            height: `${tile.height}px`,
                            border: `1px solid ${tile.borderColor}`,
                            boxShadow: tile.boxShadow,
                            backgroundImage: tile.backgroundImage,
                            color: tile.color,
                            "--ui-bg": tile.bg,
                            "--ui-radius": tile.borderRadius,
                            "--panel-fill": tile.panelFill,
                            "--tile-dx": `${tile.dx}px`,
                            "--tile-dy": `${tile.dy}px`,
                            "--tile-arc-x": `${tile.arcX}px`,
                            "--tile-arc-y": `${tile.arcY}px`,
                            "--tile-sx": `${tile.scaleX}`,
                            "--tile-sy": `${tile.scaleY}`,
                            "--tile-rot": `${tile.rotDeg}deg`,
                            "--clip-start": tile.startClipPath,
                            "--clip-end": tile.targetClipPath,
                            animationDuration: `${tile.durationMs}ms`,
                            animationDelay: `${tile.delayMs}ms`,
                            zIndex: tile.isSecondaryShard ? 1 : 2,
                          } as React.CSSProperties)
                        : ({
                            left: `${tile.panelLeft}px`,
                            top: `${tile.panelTop}px`,
                            width: `${tile.panelWidth}px`,
                            height: `${tile.panelHeight}px`,
                            backgroundColor: tile.panelFill,
                            clipPath: tile.targetClipPath,
                            zIndex: tile.isSecondaryShard ? 1 : 2,
                          } as React.CSSProperties)
                    }
                  >
                    {phase === "assembling" && (
                      <ClonedSnapshotContent
                        node={tile.clonedNode}
                        label={tile.label}
                      />
                    )}
                  </div>
                ))}

                {/* Stitched seams & 3D spherical lighting overlay locking over the morphed panels */}
                <svg
                  viewBox="0 0 200 200"
                  className={`absolute inset-0 w-full h-full pointer-events-none z-10 ${
                    phase === "assembling" ? "team-entry-core-lock" : "opacity-100"
                  }`}
                  shapeRendering="geometricPrecision"
                >
                  <defs>
                    <radialGradient id="teft-sphere-shade" cx="34%" cy="28%" r="72%">
                      <stop offset="0%" stopColor="rgba(255,255,255,0.38)" />
                      <stop offset="48%" stopColor="rgba(255,255,255,0.02)" />
                      <stop offset="82%" stopColor="rgba(15,23,42,0.24)" />
                      <stop offset="100%" stopColor="rgba(2,6,23,0.62)" />
                    </radialGradient>
                    <clipPath id="teft-sphere-clip">
                      <circle cx="100" cy="100" r="88" />
                    </clipPath>
                  </defs>

                  <g clipPath="url(#teft-sphere-clip)">
                    {puzzlePanels.map((panel) => (
                      <polygon
                        key={`seam-${panel.id}`}
                        points={panel.points}
                        fill="none"
                        stroke={panel.isPentagon ? "#0f172a" : "#64748b"}
                        strokeWidth={panel.isPentagon ? "1.8" : "1.35"}
                        strokeLinejoin="round"
                      />
                    ))}
                    <circle
                      cx="100"
                      cy="100"
                      r="88"
                      fill="url(#teft-sphere-shade)"
                    />
                  </g>

                  <circle
                    cx="100"
                    cy="100"
                    r="88"
                    fill="none"
                    stroke="#0f172a"
                    strokeWidth="2.4"
                  />

                  {phase === "shooting" && (
                    <circle
                      cx="100"
                      cy="100"
                      r="87"
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="2.6"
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
