export type ParticleColor = 0 | 1; // 0 = teal, 1 = white

export interface ParticleTarget {
  tx: number;
  ty: number;
  color: ParticleColor;
  size: number;
}

export interface Particle extends ParticleTarget {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface PointerState {
  x: number;
  y: number;
  active: boolean;
}

export interface StepOptions {
  k?: number;
  damping?: number;
  repelRadius?: number;
  repelStrength?: number;
  footballSize?: number;
}

export type ViewportKind = "desktop" | "mobile";

/**
 * Computes the football canvas side in px:
 * - desktop: min(0.98 * columnWidth, blockHeight - 32, 920)
 * - mobile: min(0.92 * columnWidth, 480)
 */
export function computeFootballSide(
  columnWidth: number,
  blockHeight: number,
  viewportKind: ViewportKind
): number {
  if (columnWidth <= 0) return 0;
  if (viewportKind === "mobile") {
    return Math.max(0, Math.min(0.92 * columnWidth, 480));
  }
  if (blockHeight <= 32) return 0;
  return Math.max(0, Math.min(0.98 * columnWidth, blockHeight - 32, 920));
}

export function getFootballParticleCount(
  footballSide: number,
  viewportKind: ViewportKind
): number {
  if (viewportKind === "mobile") return 1600;
  return footballSide >= 600 ? 3200 : 2600;
}

/**
 * Dot half-size in px: scales linearly from 1.2 px at 400 px football to 2.2 px at 900 px (clamped).
 */
export function getFootballDotHalfSize(footballSide: number): number {
  const t = Math.max(0, Math.min(1, (footballSide - 400) / 500));
  return 1.2 + t * 1.0;
}

export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pointInPolygon(px: number, py: number, poly: Array<[number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function rasterizeCanvas(grid: number): {
  dense: Array<[number, number]>;
  sparse: Array<[number, number]>;
} {
  const canvas = document.createElement("canvas");
  canvas.width = grid;
  canvas.height = grid;
  const ctx = canvas.getContext("2d");
  if (!ctx) return rasterizeSoftware(grid);

  const cx = grid / 2;
  const cy = grid / 2;
  const r = grid * 0.44;

  // Interior panel mask in green channel
  ctx.fillStyle = "rgb(0, 255, 0)";
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.96, 0, Math.PI * 2);
  ctx.fill();

  // Dense features in red channel: outer circle, central pentagon, five seams + outer V-branches
  ctx.strokeStyle = "rgb(255, 0, 0)";
  ctx.fillStyle = "rgb(255, 0, 0)";
  ctx.lineWidth = Math.max(2, grid * 0.018);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  const pentR = r * 0.31;
  const pentVerts: Array<[number, number]> = [];
  for (let i = 0; i < 5; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    pentVerts.push([cx + Math.cos(angle) * pentR, cy + Math.sin(angle) * pentR]);
  }

  ctx.beginPath();
  pentVerts.forEach(([vx, vy], idx) => {
    if (idx === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  });
  ctx.closePath();
  ctx.fill();

  ctx.lineWidth = Math.max(1.8, grid * 0.015);
  for (let i = 0; i < 5; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    const [px, py] = pentVerts[i];
    const jx = cx + Math.cos(angle) * (r * 0.72);
    const jy = cy + Math.sin(angle) * (r * 0.72);
    const ox = cx + Math.cos(angle) * r;
    const oy = cy + Math.sin(angle) * r;

    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(ox, oy);
    ctx.stroke();

    // Subtle outer pentagon-branch seams near perimeter for football silhouette
    const leftAngle = angle - 0.36;
    const rightAngle = angle + 0.36;
    ctx.beginPath();
    ctx.moveTo(jx, jy);
    ctx.lineTo(cx + Math.cos(leftAngle) * (r * 0.96), cy + Math.sin(leftAngle) * (r * 0.96));
    ctx.moveTo(jx, jy);
    ctx.lineTo(cx + Math.cos(rightAngle) * (r * 0.96), cy + Math.sin(rightAngle) * (r * 0.96));
    ctx.stroke();
  }

  const data = ctx.getImageData(0, 0, grid, grid).data;
  const dense: Array<[number, number]> = [];
  const sparse: Array<[number, number]> = [];

  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid; x++) {
      const idx = (y * grid + x) * 4;
      if (data[idx] > 128) {
        dense.push([x, y]);
      } else if (data[idx + 1] > 128) {
        sparse.push([x, y]);
      }
    }
  }

  return { dense, sparse };
}

function rasterizeSoftware(grid: number): {
  dense: Array<[number, number]>;
  sparse: Array<[number, number]>;
} {
  const cx = grid / 2;
  const cy = grid / 2;
  const r = grid * 0.44;
  const pentR = r * 0.31;
  const outlineHalfW = Math.max(1.2, grid * 0.011);
  const seamHalfW = Math.max(1.0, grid * 0.009);

  const pentVerts: Array<[number, number]> = [];
  const seams: Array<[number, number, number, number]> = [];
  for (let i = 0; i < 5; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    const px = cx + Math.cos(angle) * pentR;
    const py = cy + Math.sin(angle) * pentR;
    pentVerts.push([px, py]);
    seams.push([px, py, cx + Math.cos(angle) * r, cy + Math.sin(angle) * r]);
  }

  const dense: Array<[number, number]> = [];
  const sparse: Array<[number, number]> = [];

  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d > r + outlineHalfW) continue;

      let isDense = Math.abs(d - r) <= outlineHalfW || pointInPolygon(x, y, pentVerts);
      if (!isDense) {
        for (let i = 0; i < seams.length; i++) {
          const [ax, ay, bx, by] = seams[i];
          if (distToSegment(x, y, ax, ay, bx, by) <= seamHalfW) {
            isDense = true;
            break;
          }
        }
      }

      if (isDense) {
        dense.push([x, y]);
      } else if (d < r * 0.96) {
        sparse.push([x, y]);
      }
    }
  }

  return { dense, sparse };
}

export function sampleFootballTargets(
  count: number,
  size: number,
  seed = 1337,
  rng?: () => number
): ParticleTarget[] {
  if (count <= 0 || size <= 0) return [];

  const rand = rng ?? createRng(seed);
  const grid = Math.max(120, Math.min(220, Math.round(size)));
  const { dense, sparse } =
    typeof document !== "undefined" ? rasterizeCanvas(grid) : rasterizeSoftware(grid);

  if (dense.length === 0 && sparse.length === 0) return [];

  const scale = size / grid;
  const denseCount = sparse.length > 0 ? Math.round(count * 0.8) : count;
  const sparseCount = Math.max(0, count - denseCount);
  const dotBase = getFootballDotHalfSize(size) * 2;
  const targets: ParticleTarget[] = [];

  for (let i = 0; i < denseCount && targets.length < count; i++) {
    const src = dense.length > 0 ? dense : sparse;
    const [gx, gy] = src[Math.floor(rand() * src.length)];
    targets.push({
      tx: (gx + (rand() - 0.5) * 0.9) * scale,
      ty: (gy + (rand() - 0.5) * 0.9) * scale,
      color: rand() < 0.68 ? 0 : 1,
      size: dotBase + (rand() - 0.5) * 0.5,
    });
  }

  for (let i = 0; i < sparseCount && targets.length < count; i++) {
    const src = sparse.length > 0 ? sparse : dense;
    const [gx, gy] = src[Math.floor(rand() * src.length)];
    targets.push({
      tx: (gx + (rand() - 0.5) * 0.9) * scale,
      ty: (gy + (rand() - 0.5) * 0.9) * scale,
      color: rand() < 0.2 ? 0 : 1,
      size: dotBase * 0.85,
    });
  }

  return targets;
}

export function createParticles(targets: ParticleTarget[]): Particle[] {
  return targets.map((t) => ({
    ...t,
    x: t.tx,
    y: t.ty,
    vx: 0,
    vy: 0,
  }));
}

export function step(
  particles: Particle[],
  pointer: PointerState,
  dt: number,
  options: StepOptions = {}
): void {
  const dtNorm = Math.max(0.25, Math.min(dt, 32) / 16.667);
  const k = options.k ?? 0.06;
  const damping = options.damping ?? 0.82;
  const footballSize = options.footballSize ?? 400;
  const repelRadius = options.repelRadius ?? footballSize * 0.22;
  const repelRadiusSq = repelRadius * repelRadius;
  const repelStrength = options.repelStrength ?? Math.max(2.4, footballSize * 0.0085);
  const dampFactor = Math.pow(damping, dtNorm);

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    let ax = (p.tx - p.x) * k;
    let ay = (p.ty - p.y) * k;

    if (pointer.active) {
      const dx = p.x - pointer.x;
      const dy = p.y - pointer.y;
      const distSq = dx * dx + dy * dy;
      if (distSq < repelRadiusSq) {
        const dist = Math.sqrt(distSq) || 0.001;
        const falloff = 1 - dist / repelRadius;
        const force = repelStrength * falloff;
        ax += (dx / dist) * force;
        ay += (dy / dist) * force;
      }
    }

    p.vx = (p.vx + ax * dtNorm) * dampFactor;
    p.vy = (p.vy + ay * dtNorm) * dampFactor;
    p.x += p.vx * dtNorm;
    p.y += p.vy * dtNorm;
  }
}

export function isSettled(particles: Particle[], pointer: PointerState): boolean {
  if (pointer.active) return false;
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    if (
      Math.abs(p.tx - p.x) > 0.35 ||
      Math.abs(p.ty - p.y) > 0.35 ||
      Math.abs(p.vx) > 0.04 ||
      Math.abs(p.vy) > 0.04
    ) {
      return false;
    }
  }
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    p.x = p.tx;
    p.y = p.ty;
    p.vx = 0;
    p.vy = 0;
  }
  return true;
}
