export type ParticleColor = 0 | 1;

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
export type LineSegment = [number, number, number, number];

const DEG = Math.PI / 180;
const WEDGE_RAD = Math.PI / 5; // 36 deg
const ROT_STEP = (2 * Math.PI) / 5; // 72 deg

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

/**
 * Neutral grey dot color for the live theme.
 */
export function themeGrey(theme: string | null | undefined): "#a3a3a3" | "#525252" {
  return theme === "light" ? "#525252" : "#a3a3a3";
}

/**
 * Dot half-size in px: scales linearly from 1.2 px at 400 px football to 2.2 px at 900 px (clamped).
 */
export function getFootballDotHalfSize(footballSide: number): number {
  const t = Math.max(0, Math.min(1, (footballSide - 400) / 500));
  return 1.2 + t * 1.0;
}

/**
 * Target arc-length spacing between dots, derived from canvas side.
 * Tuned for ~2000-3200 dots at size 800.
 */
export function spacingForSize(size: number): number {
  if (size <= 0) return 4;
  return Math.max(2.8, size * 0.0052);
}

function polar(r: number, angleRad: number): [number, number] {
  return [r * Math.sin(angleRad), -r * Math.cos(angleRad)];
}

function buildWedgeSegments(r: number): LineSegment[] {
  const segs: LineSegment[] = [];

  // 1. Central pentagon concentric rings (8 rings)
  const rPent = 0.31 * r;
  const cos36 = Math.cos(WEDGE_RAD);
  const rings = 8;
  for (let m = 1; m <= rings; m++) {
    const rm = rPent * (m / rings);
    const [ax, ay] = polar(rm, 0);
    const [bx, by] = polar(rm * cos36, WEDGE_RAD);
    segs.push([ax, ay, bx, by]);
  }

  // 2. Radial seam from central pentagon vertex to junction
  const rJoin = 0.64 * r;
  const [sx0, sy0] = polar(rPent, 0);
  const [sx1, sy1] = polar(rJoin, 0);
  segs.push([sx0, sy0, sx1, sy1]);

  // 3. Hexagon seam from junction to rim pentagon corner
  const cornerAngle = 22 * DEG;
  const rCorner = 0.80 * r;
  const [cx0, cy0] = polar(rCorner, cornerAngle);
  segs.push([sx1, sy1, cx0, cy0]);

  // 4. Rim partial pentagon boundary + concentric fill rings
  const innerRimR = 0.72 * r;
  const outerRimAngle = 25 * DEG;
  const [ix, iy] = polar(innerRimR, WEDGE_RAD);
  const [ox, oy] = polar(0.988 * r, outerRimAngle);
  segs.push([cx0, cy0, ix, iy]);
  segs.push([cx0, cy0, ox, oy]);

  const [centerRimX, centerRimY] = polar(0.91 * r, WEDGE_RAD);
  const rimFactors = [0.33, 0.66];
  for (const f of rimFactors) {
    const fcx = centerRimX + (cx0 - centerRimX) * f;
    const fcy = centerRimY + (cy0 - centerRimY) * f;
    const fix = centerRimX + (ix - centerRimX) * f;
    const fiy = centerRimY + (iy - centerRimY) * f;
    const fox = centerRimX + (ox - centerRimX) * f;
    const foy = centerRimY + (oy - centerRimY) * f;
    segs.push([fcx, fcy, fix, fiy]);
    segs.push([fcx, fcy, fox, foy]);
  }

  // 5. Outer ring arc (approximated as 12 chord segments for line inspection)
  const arcSteps = 12;
  for (let i = 0; i < arcSteps; i++) {
    const a0 = (i / arcSteps) * WEDGE_RAD;
    const a1 = ((i + 1) / arcSteps) * WEDGE_RAD;
    const [p0x, p0y] = polar(r, a0);
    const [p1x, p1y] = polar(r, a1);
    segs.push([p0x, p0y, p1x, p1y]);
  }

  return segs;
}

function reflect36(x: number, y: number): [number, number] {
  // Reflection across theta = 36 deg (direction u = (sin 36, -cos 36))
  const ux = Math.sin(WEDGE_RAD);
  const uy = -Math.cos(WEDGE_RAD);
  const dot = x * ux + y * uy;
  return [2 * dot * ux - x, 2 * dot * uy - y];
}

function rotatePoint(x: number, y: number, angle: number): [number, number] {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [x * c - y * s, x * s + y * c];
}

/**
 * Builds the full D5-symmetric line set for the classic football projection.
 * Line segments are constructed in one 36-degree wedge and replicated by reflection + 5-fold rotation.
 */
export function buildFootballLines(size: number): LineSegment[] {
  if (size <= 0) return [];
  const cx = size / 2;
  const cy = size / 2;
  const r = 0.47 * size;
  const wedge = buildWedgeSegments(r);
  const lines: LineSegment[] = [];

  for (let k = 0; k < 5; k++) {
    const angle = k * ROT_STEP;
    for (let i = 0; i < wedge.length; i++) {
      const [ax, ay, bx, by] = wedge[i];
      const [rax, ray] = rotatePoint(ax, ay, angle);
      const [rbx, rby] = rotatePoint(bx, by, angle);
      lines.push([cx + rax, cy + ray, cx + rbx, cy + rby]);

      const [max, may] = rotatePoint(-ax, ay, angle);
      const [mbx, mby] = rotatePoint(-bx, by, angle);
      lines.push([cx + max, cy + may, cx + mbx, cy + mby]);
    }
  }

  return lines;
}

/**
 * Samples deterministic, D5-symmetric dot targets at equal arc-length spacing with dedupe.
 */
export function sampleFootballTargets(
  size: number,
  spacing: number = spacingForSize(size)
): ParticleTarget[] {
  if (size <= 0 || spacing <= 0) return [];

  const cx = size / 2;
  const cy = size / 2;
  const r = 0.47 * size;
  const dotSize = getFootballDotHalfSize(size) * 2;
  const minDist = 0.4 * spacing;
  const minDistSq = minDist * minDist;

  // Build candidate points in the fundamental 36-deg wedge [0, WEDGE_RAD]
  const candidates: Array<[number, number]> = [[0, 0]];

  // Sample the outer ring arc first at exact equal arc-length
  const arcLen = r * WEDGE_RAD;
  const nArc = Math.max(1, Math.round(arcLen / spacing));
  for (let s = 0; s <= nArc; s++) {
    const angle = (s / nArc) * WEDGE_RAD;
    candidates.push(polar(r, angle));
  }

  // Sample straight wedge segments (excluding the 12-chord outer arc at the end)
  const wedgeSegs = buildWedgeSegments(r);
  const straightCount = wedgeSegs.length - 12;
  for (let i = 0; i < straightCount; i++) {
    const [ax, ay, bx, by] = wedgeSegs[i];
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 1e-6) continue;
    const n = Math.max(1, Math.round(len / spacing));
    for (let s = 0; s <= n; s++) {
      const t = s / n;
      candidates.push([ax + (bx - ax) * t, ay + (by - ay) * t]);
    }
  }

  // Dedupe within the fundamental wedge while respecting mirror boundaries (0 deg & 36 deg)
  const keptWedge: Array<[number, number]> = [];
  const ux36 = Math.sin(WEDGE_RAD);
  const uy36 = -Math.cos(WEDGE_RAD);

  for (let i = 0; i < candidates.length; i++) {
    const [px, py] = candidates[i];
    const onAxis0 = Math.abs(px) < 1e-4;
    const dist36Perp = Math.abs(px * -uy36 + py * ux36);
    const onAxis36 = dist36Perp < 1e-4;

    // Avoid interior points whose own mirror image across 0 or 36 deg would be < minDist away
    if (!onAxis0 && 2 * Math.abs(px) < minDist) continue;
    if (!onAxis36 && 2 * dist36Perp < minDist) continue;

    let tooClose = false;
    for (let j = 0; j < keptWedge.length; j++) {
      const [qx, qy] = keptWedge[j];
      const dx = px - qx;
      const dy = py - qy;
      if (dx * dx + dy * dy < minDistSq) {
        tooClose = true;
        break;
      }
      // Check against reflected copies across 0 deg and 36 deg
      const dx0 = px + qx;
      if (dx0 * dx0 + dy * dy < minDistSq) {
        tooClose = true;
        break;
      }
      const [rqx, rqy] = reflect36(qx, qy);
      const dx36 = px - rqx;
      const dy36 = py - rqy;
      if (dx36 * dx36 + dy36 * dy36 < minDistSq) {
        tooClose = true;
        break;
      }
    }
    if (!tooClose) {
      keptWedge.push([px, py]);
    }
  }

  // Replicate kept wedge points by reflection + 5 rotations, merging exact axis overlaps
  const targets: ParticleTarget[] = [];
  const axisEpsSq = 1e-4;

  const pushUnique = (tx: number, ty: number) => {
    for (let i = 0; i < targets.length; i++) {
      const dx = targets[i].tx - tx;
      const dy = targets[i].ty - ty;
      if (dx * dx + dy * dy < axisEpsSq) return;
    }
    targets.push({ tx, ty, color: 0, size: dotSize });
  };

  for (let i = 0; i < keptWedge.length; i++) {
    const [wx, wy] = keptWedge[i];
    for (let k = 0; k < 5; k++) {
      const angle = k * ROT_STEP;
      const [rx, ry] = rotatePoint(wx, wy, angle);
      pushUnique(cx + rx, cy + ry);
      const [mx, my] = rotatePoint(-wx, wy, angle);
      pushUnique(cx + mx, cy + my);
    }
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
