"use client";

import React, { useEffect, useRef } from "react";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface TruncatedIcosahedronMesh {
  vertices: Vec3[];
  edges: [number, number][];
  pentagons: number[][];
  hexagons: number[][];
  pentagonSet: Set<number>;
}

function normalize3(v: Vec3): Vec3 {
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

export function rotateEuler3(v: Vec3, rx: number, ry: number, rz: number): Vec3 {
  // Rotate around X
  const cosX = Math.cos(rx);
  const sinX = Math.sin(rx);
  const y1 = v.y * cosX - v.z * sinX;
  const z1 = v.y * sinX + v.z * cosX;
  const x1 = v.x;

  // Rotate around Y
  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);
  const x2 = x1 * cosY + z1 * sinY;
  const z2 = -x1 * sinY + z1 * cosY;
  const y2 = y1;

  // Rotate around Z
  const cosZ = Math.cos(rz);
  const sinZ = Math.sin(rz);
  return {
    x: x2 * cosZ - y2 * sinZ,
    y: x2 * sinZ + y2 * cosZ,
    z: z2,
  };
}

const TELSTAR_MESH: TruncatedIcosahedronMesh = (() => {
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
  ].map(normalize3);

  // Build adjacency for icosahedron (neighbors have dot > 0.4)
  const neighbors: number[][] = icoVerts.map(() => []);
  for (let i = 0; i < icoVerts.length; i++) {
    for (let j = i + 1; j < icoVerts.length; j++) {
      if (dot3(icoVerts[i], icoVerts[j]) > 0.4) {
        neighbors[i].push(j);
        neighbors[j].push(i);
      }
    }
  }

  // Directed edge (i -> j) maps to vertex index of normalize(2 * icoVerts[i] + icoVerts[j])
  const vertices: Vec3[] = [];
  const edgePointMap = new Map<string, number>();
  const getEdgePoint = (i: number, j: number): number => {
    const key = `${i}_${j}`;
    const existing = edgePointMap.get(key);
    if (existing !== undefined) return existing;
    const vi = icoVerts[i];
    const vj = icoVerts[j];
    const pt = normalize3({
      x: 2 * vi.x + vj.x,
      y: 2 * vi.y + vj.y,
      z: 2 * vi.z + vj.z,
    });
    const idx = vertices.length;
    vertices.push(pt);
    edgePointMap.set(key, idx);
    return idx;
  };

  // Order cyclic points around a face normal
  const sortCyclic = (indices: number[], normal: Vec3): number[] => {
    const ref = normalize3(sub3(vertices[indices[0]], normal));
    const t = normalize3(cross3(normal, ref));
    const b = normalize3(cross3(normal, t));
    return [...indices].sort((a, bIdx) => {
      const angA = Math.atan2(dot3(vertices[a], b), dot3(vertices[a], t));
      const angB = Math.atan2(dot3(vertices[bIdx], b), dot3(vertices[bIdx], t));
      return angA - angB;
    });
  };

  const pentagons: number[][] = [];
  const pentagonSet = new Set<number>();
  for (let i = 0; i < icoVerts.length; i++) {
    const pts = neighbors[i].map((j) => getEdgePoint(i, j));
    pts.forEach((idx) => pentagonSet.add(idx));
    pentagons.push(sortCyclic(pts, icoVerts[i]));
  }

  const hexagons: number[][] = [];
  for (let i = 0; i < icoVerts.length; i++) {
    for (const j of neighbors[i]) {
      if (j <= i) continue;
      for (const k of neighbors[i]) {
        if (k <= j) continue;
        if (dot3(icoVerts[j], icoVerts[k]) > 0.4) {
          const faceNormal = normalize3({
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
          hexagons.push(sortCyclic(pts, faceNormal));
        }
      }
    }
  }

  const edgeSet = new Set<string>();
  const edges: [number, number][] = [];
  const addPolyEdges = (poly: number[]) => {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const lo = Math.min(a, b);
      const hi = Math.max(a, b);
      const key = `${lo}_${hi}`;
      if (!edgeSet.has(key)) {
        edgeSet.add(key);
        edges.push([lo, hi]);
      }
    }
  };
  pentagons.forEach(addPolyEdges);
  hexagons.forEach(addPolyEdges);

  return { vertices, edges, pentagons, hexagons, pentagonSet };
})();

export interface DrawDetailedFootballOptions {
  /** Accent glow intensity 0..1.5 */
  glow?: number;
  /** Whether to draw subtle ambient outer halo */
  outerHalo?: boolean;
}

/**
 * Pure 2D canvas draw routine for a true 3D rotating truncated-icosahedron
 * geodesic particle football matching MeshMat's dark-emerald + amber aesthetic.
 */
export function drawDetailedParticleFootball(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rx: number,
  ry: number,
  rz: number,
  options: DrawDetailedFootballOptions = {}
): void {
  if (radius <= 1) return;
  const glow = options.glow ?? 1;

  // Transform all 60 vertices once
  const rotated = TELSTAR_MESH.vertices.map((v) => rotateEuler3(v, rx, ry, rz));
  const projected = rotated.map((v) => ({
    x: cx + v.x * radius,
    y: cy + v.y * radius,
    z: v.z,
  }));

  ctx.save();

  // Optional subtle outer white/slate energy halo
  if (options.outerHalo) {
    const haloGrad = ctx.createRadialGradient(cx, cy, radius * 0.72, cx, cy, radius * 1.32);
    haloGrad.addColorStop(0, `rgba(255, 255, 255, ${0.24 * glow})`);
    haloGrad.addColorStop(0.55, `rgba(226, 232, 240, ${0.1 * glow})`);
    haloGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.32, 0, Math.PI * 2);
    ctx.fill();
  }

  // Clip sphere interior for crisp geodesic projection (slate-white depth)
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  const sphereBg = ctx.createRadialGradient(
    cx - radius * 0.34,
    cy - radius * 0.34,
    radius * 0.08,
    cx,
    cy,
    radius
  );
  sphereBg.addColorStop(0, "#334155");
  sphereBg.addColorStop(0.58, "#1e293b");
  sphereBg.addColorStop(1, "#0f172a");
  ctx.fillStyle = sphereBg;
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  // 1. Back-hemisphere wireframe seams (depth < 0) for true 3D geodesic depth
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(0.75, radius * 0.025);
  ctx.strokeStyle = "rgba(226, 232, 240, 0.18)";
  ctx.beginPath();
  for (let i = 0; i < TELSTAR_MESH.edges.length; i++) {
    const [a, b] = TELSTAR_MESH.edges[i];
    const pa = projected[a];
    const pb = projected[b];
    if (pa.z + pb.z < 0) {
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
    }
  }
  ctx.stroke();

  // 2. Depth-sorted front-facing hexagonal & pentagonal panels
  interface RenderFace {
    indices: number[];
    avgZ: number;
    isPentagon: boolean;
  }
  const faces: RenderFace[] = [];

  for (let i = 0; i < TELSTAR_MESH.hexagons.length; i++) {
    const poly = TELSTAR_MESH.hexagons[i];
    let zSum = 0;
    for (let k = 0; k < poly.length; k++) zSum += projected[poly[k]].z;
    const avgZ = zSum / poly.length;
    if (avgZ > -0.12) {
      faces.push({ indices: poly, avgZ, isPentagon: false });
    }
  }

  for (let i = 0; i < TELSTAR_MESH.pentagons.length; i++) {
    const poly = TELSTAR_MESH.pentagons[i];
    let zSum = 0;
    for (let k = 0; k < poly.length; k++) zSum += projected[poly[k]].z;
    const avgZ = zSum / poly.length;
    if (avgZ > -0.12) {
      faces.push({ indices: poly, avgZ, isPentagon: true });
    }
  }

  faces.sort((a, b) => a.avgZ - b.avgZ);

  const seamWidth = Math.max(1.0, radius * 0.036);
  for (let i = 0; i < faces.length; i++) {
    const f = faces[i];
    const depthAlpha = Math.max(0.15, Math.min(1, (f.avgZ + 0.15) / 0.85));

    ctx.beginPath();
    const p0 = projected[f.indices[0]];
    ctx.moveTo(p0.x, p0.y);
    for (let k = 1; k < f.indices.length; k++) {
      const pk = projected[f.indices[k]];
      ctx.lineTo(pk.x, pk.y);
    }
    ctx.closePath();

    if (f.isPentagon) {
      ctx.fillStyle = `rgba(15, 23, 42, ${(0.82 * depthAlpha).toFixed(3)})`;
      ctx.fill();
      ctx.lineWidth = seamWidth;
      ctx.strokeStyle = `rgba(226, 232, 240, ${(0.82 * depthAlpha * glow).toFixed(3)})`;
      ctx.stroke();
    } else {
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.18 * depthAlpha).toFixed(3)})`;
      ctx.fill();
      ctx.lineWidth = seamWidth * 0.85;
      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.86 * depthAlpha * glow).toFixed(3)})`;
      ctx.stroke();
    }
  }

  // 3. Rim shading & specular highlight inside clipped sphere
  const rimShade = ctx.createRadialGradient(
    cx - radius * 0.35,
    cy - radius * 0.32,
    radius * 0.12,
    cx,
    cy,
    radius
  );
  rimShade.addColorStop(0, "rgba(255, 255, 255, 0.24)");
  rimShade.addColorStop(0.65, "rgba(148, 163, 184, 0.06)");
  rimShade.addColorStop(1, "rgba(2, 6, 23, 0.62)");
  ctx.fillStyle = rimShade;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

  ctx.restore(); // end interior clip

  // 4. Depth-sorted glowing geodesic vertex particles
  const sortedVerts = projected
    .map((p, idx) => ({ ...p, idx }))
    .sort((a, b) => a.z - b.z);

  const baseDotR = Math.max(1.05, radius * 0.044);
  for (let i = 0; i < sortedVerts.length; i++) {
    const v = sortedVerts[i];
    if (v.z < -0.25) {
      // Faint back-hemisphere vertex particle
      ctx.fillStyle = "rgba(226, 232, 240, 0.2)";
      ctx.beginPath();
      ctx.arc(v.x, v.y, baseDotR * 0.55, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }

    const frontWeight = Math.max(0.2, Math.min(1, (v.z + 0.25) / 1.15));
    const isBrightWhite = v.idx % 5 === 0;
    const dotR = baseDotR * (0.65 + 0.5 * frontWeight);

    // Soft particle glow
    ctx.fillStyle = isBrightWhite
      ? `rgba(255, 255, 255, ${(0.42 * frontWeight * glow).toFixed(3)})`
      : `rgba(226, 232, 240, ${(0.34 * frontWeight * glow).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(v.x, v.y, dotR * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Crisp particle core
    ctx.fillStyle = isBrightWhite
      ? `rgba(255, 255, 255, ${(0.98 * frontWeight).toFixed(3)})`
      : `rgba(241, 245, 249, ${(0.95 * frontWeight).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(v.x, v.y, dotR, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Subtle crisp white/slate rim lighting ring
  ctx.lineWidth = Math.max(1.1, radius * 0.032);
  ctx.strokeStyle = `rgba(255, 255, 255, ${(0.62 * glow).toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(cx, cy, radius - ctx.lineWidth * 0.5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

export interface DetailedParticleFootballProps {
  size?: number;
  spinSpeed?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  outerHalo?: boolean;
  glow?: number;
  className?: string;
}

/**
 * Reusable 3D rotating truncated-icosahedron geodesic particle football component.
 */
export function DetailedParticleFootball({
  size = 44,
  spinSpeed = 1.6,
  rx: fixedRx,
  ry: fixedRy,
  rz: fixedRz,
  outerHalo = false,
  glow = 1,
  className = "",
}: DetailedParticleFootballProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const pad = outerHalo ? Math.ceil(size * 0.28) : 4;
    const totalSize = size + pad * 2;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(totalSize * dpr);
    canvas.height = Math.round(totalSize * dpr);

    const isControlled =
      typeof fixedRx === "number" &&
      typeof fixedRy === "number" &&
      typeof fixedRz === "number";

    const renderFrame = (rx: number, ry: number, rz: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, totalSize, totalSize);
      drawDetailedParticleFootball(
        ctx,
        totalSize / 2,
        totalSize / 2,
        size * 0.48,
        rx,
        ry,
        rz,
        { glow, outerHalo }
      );
    };

    if (isControlled) {
      renderFrame(fixedRx, fixedRy, fixedRz);
      return;
    }

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion || spinSpeed === 0) {
      renderFrame(0.35, -0.4, 0.15);
      return;
    }

    let rafId = 0;
    let last = performance.now();
    let rx = 0.35;
    let ry = -0.4;
    let rz = 0.15;

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      rx += spinSpeed * 0.65 * dt;
      ry += spinSpeed * 1.15 * dt;
      rz += spinSpeed * 0.35 * dt;
      renderFrame(rx, ry, rz);
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [size, spinSpeed, fixedRx, fixedRy, fixedRz, outerHalo, glow]);

  const pad = outerHalo ? Math.ceil(size * 0.28) : 4;
  const totalSize = size + pad * 2;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{ width: `${totalSize}px`, height: `${totalSize}px` }}
      className={`block pointer-events-none select-none ${className}`}
    />
  );
}
