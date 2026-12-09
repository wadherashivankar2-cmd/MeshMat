export interface StarballParticle {
  hx: number;
  hy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  size: number;
}

export interface StarballPointer {
  x: number;
  y: number;
  active: boolean;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface StarVertex {
  p: Vec3;
  t: Vec3;
  b: Vec3;
}

const ROT_X = 0.32;
const ROT_Y = -0.26;
const SPHERE_SAMPLES = 5200;
const REPEL_RADIUS = 96;
const SPRING_K = 0.085;
const DAMPING = 0.84;
const SETTLE_EPS = 0.03;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function dot3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function normalize3(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function rotate3(v: Vec3, rx: number, ry: number): Vec3 {
  const cosX = Math.cos(rx);
  const sinX = Math.sin(rx);
  const y1 = v.y * cosX - v.z * sinX;
  const z1 = v.y * sinX + v.z * cosX;

  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);
  return {
    x: v.x * cosY + z1 * sinY,
    y: y1,
    z: -v.x * sinY + z1 * cosY,
  };
}

const LIGHT_DIR = normalize3({ x: -0.45, y: -0.55, z: 0.7 });

const STAR_VERTICES: StarVertex[] = (() => {
  const phi = (1 + Math.sqrt(5)) / 2;
  const raw: Vec3[] = [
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
  ].map((v) => rotate3(normalize3(v), ROT_X, ROT_Y));

  return raw.map((p, idx) => {
    let neighbor: Vec3 | null = null;
    for (let j = 0; j < raw.length; j++) {
      if (j === idx) continue;
      if (dot3(p, raw[j]) > 0.4) {
        neighbor = raw[j];
        break;
      }
    }
    const ref = neighbor ?? { x: 0, y: 1, z: 0 };
    const proj = dot3(ref, p);
    const t = normalize3({
      x: ref.x - proj * p.x,
      y: ref.y - proj * p.y,
      z: ref.z - proj * p.z,
    });
    const b = normalize3(cross3(p, t));
    return { p, t, b };
  });
})();

/**
 * Generates deterministic 3D spherical Starball particles centered in (width, height).
 */
export function buildStarballParticles(width: number, height: number): StarballParticle[] {
  if (width <= 0 || height <= 0) return [];

  const cx = width / 2;
  const cy = height / 2;
  const R = Math.min(width, height) * 0.495;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const particles: StarballParticle[] = [];

  for (let i = 0; i < SPHERE_SAMPLES; i++) {
    const y0 = 1 - (2 * (i + 0.5)) / SPHERE_SAMPLES;
    const r0 = Math.sqrt(Math.max(0, 1 - y0 * y0));
    const phi0 = i * goldenAngle;
    const u = rotate3(
      { x: Math.cos(phi0) * r0, y: y0, z: Math.sin(phi0) * r0 },
      ROT_X,
      ROT_Y
    );

    if (u.z < 0.14) continue;

    let bestDot = -2;
    let secondDot = -2;
    let bestIdx = 0;
    for (let v = 0; v < STAR_VERTICES.length; v++) {
      const d = dot3(u, STAR_VERTICES[v].p);
      if (d > bestDot) {
        secondDot = bestDot;
        bestDot = d;
        bestIdx = v;
      } else if (d > secondDot) {
        secondDot = d;
      }
    }

    const star = STAR_VERTICES[bestIdx];
    const ang = Math.acos(clamp(bestDot, -1, 1));
    const theta = Math.atan2(dot3(u, star.b), dot3(u, star.t));
    const starEdge = 0.24 + 0.33 * Math.pow(0.5 * (1 + Math.cos(5 * theta)), 1.35);
    const shade = 0.35 + 0.65 * Math.max(0, dot3(u, LIGHT_DIR));

    let alpha: number;
    let size: number;

    if (Math.abs(ang - starEdge) < 0.022) {
      alpha = 0.95;
      size = 1.65;
    } else if (ang > starEdge) {
      const isGroove = bestDot - secondDot < 0.025;
      alpha = isGroove ? 0.25 : clamp(0.45 + 0.55 * shade, 0.45, 1.0);
      size = 1.25 + 0.65 * shade;
    } else {
      if (Math.sin(18 * ang + 5 * theta) <= -0.15) continue;
      alpha = 0.28 + 0.32 * shade;
      size = 1.15;
    }

    const hx = cx + u.x * R;
    const hy = cy + u.y * R;
    particles.push({ hx, hy, x: hx, y: hy, vx: 0, vy: 0, alpha, size });
  }

  // Crisp outer spherical rim every 1.5 degrees
  const rimR = R * 0.992;
  for (let deg = 0; deg < 360; deg += 1.5) {
    const rad = (deg * Math.PI) / 180;
    const hx = cx + Math.cos(rad) * rimR;
    const hy = cy + Math.sin(rad) * rimR;
    particles.push({ hx, hy, x: hx, y: hy, vx: 0, vy: 0, alpha: 1.0, size: 1.5 });
  }

  return particles;
}

export function stepStarball(
  particles: StarballParticle[],
  pointer: StarballPointer,
  dt: number
): void {
  const dtNorm = Math.max(0.25, Math.min(dt, 32) / 16.667);
  const damp = Math.pow(DAMPING, dtNorm);
  const repelRadiusSq = REPEL_RADIUS * REPEL_RADIUS;

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    let ax = (p.hx - p.x) * SPRING_K;
    let ay = (p.hy - p.y) * SPRING_K;

    if (pointer.active) {
      const dx = p.x - pointer.x;
      const dy = p.y - pointer.y;
      const distSq = dx * dx + dy * dy;
      if (distSq < repelRadiusSq) {
        const dist = Math.sqrt(distSq) || 0.001;
        const falloff = 1 - dist / REPEL_RADIUS;
        const force = falloff * falloff * 14;
        ax += (dx / dist) * force;
        ay += (dy / dist) * force;
      }
    }

    p.vx = (p.vx + ax * dtNorm) * damp;
    p.vy = (p.vy + ay * dtNorm) * damp;
    p.x += p.vx * dtNorm;
    p.y += p.vy * dtNorm;
  }
}

export function isStarballSettled(
  particles: StarballParticle[],
  pointer: StarballPointer
): boolean {
  if (pointer.active) return false;
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    if (
      Math.abs(p.hx - p.x) >= SETTLE_EPS ||
      Math.abs(p.hy - p.y) >= SETTLE_EPS ||
      Math.abs(p.vx) >= SETTLE_EPS ||
      Math.abs(p.vy) >= SETTLE_EPS
    ) {
      return false;
    }
  }
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    p.x = p.hx;
    p.y = p.hy;
    p.vx = 0;
    p.vy = 0;
  }
  return true;
}
