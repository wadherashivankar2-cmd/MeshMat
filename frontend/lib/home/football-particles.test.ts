import { describe, expect, it } from "vitest";
import {
  computeFootballSide,
  createParticles,
  getFootballDotHalfSize,
  getFootballParticleCount,
  isSettled,
  sampleFootballTargets,
  step,
  type PointerState,
} from "./football-particles";

describe("football-particles", () => {
  it("sampleFootballTargets is deterministic per seed and respects count caps", () => {
    const a = sampleFootballTargets(1400, 360, 42);
    const b = sampleFootballTargets(1400, 360, 42);
    const c = sampleFootballTargets(1400, 360, 99);

    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    expect(a.length).toBeLessThanOrEqual(1400);
    expect(a.length).toBe(1400);
    expect(sampleFootballTargets(2600, 500, 7).length).toBeLessThanOrEqual(2600);
    expect(sampleFootballTargets(0, 400, 7)).toEqual([]);
  });

  it("repulsion moves particles away and isSettled is false while displaced", () => {
    const targets = sampleFootballTargets(600, 400, 123);
    const particles = createParticles(targets);
    const pointer: PointerState = { x: 200, y: 200, active: true };

    expect(isSettled(particles, { x: 0, y: 0, active: false })).toBe(true);

    for (let i = 0; i < 12; i++) {
      step(particles, pointer, 16.667, { footballSize: 400 });
    }

    const displaced = particles.some((p) => Math.hypot(p.x - p.tx, p.y - p.ty) > 3);
    expect(displaced).toBe(true);
    expect(isSettled(particles, pointer)).toBe(false);

    // Even after pointer becomes inactive, isSettled stays false while particles are displaced
    const released: PointerState = { x: 200, y: 200, active: false };
    expect(isSettled(particles, released)).toBe(false);
  });

  it("settles within a bounded number of steps after pointer leaves and returns within 1px", () => {
    const targets = sampleFootballTargets(600, 400, 456);
    const particles = createParticles(targets);
    const activePointer: PointerState = { x: 200, y: 200, active: true };

    for (let i = 0; i < 15; i++) {
      step(particles, activePointer, 16.667, { footballSize: 400 });
    }

    const inactivePointer: PointerState = { x: 200, y: 200, active: false };
    let steps = 0;
    const maxSteps = 240;
    while (!isSettled(particles, inactivePointer) && steps < maxSteps) {
      step(particles, inactivePointer, 16.667, { footballSize: 400 });
      steps++;
    }

    expect(isSettled(particles, inactivePointer)).toBe(true);
    expect(steps).toBeLessThan(maxSteps);

    for (const p of particles) {
      expect(Math.hypot(p.x - p.tx, p.y - p.ty)).toBeLessThanOrEqual(1);
    }
  });

  it("computeFootballSide handles desktop, mobile, clamps, and 920 px cap", () => {
    expect(computeFootballSide(736, 768, "desktop")).toBeCloseTo(721.28, 2);
    expect(computeFootballSide(619, 651, "desktop")).toBeCloseTo(606.62, 2);
    expect(computeFootballSide(1000, 1032, "desktop")).toBe(920);
    expect(computeFootballSide(700, 500, "desktop")).toBe(468);
    expect(computeFootballSide(0, 500, "desktop")).toBe(0);
    expect(computeFootballSide(500, 20, "desktop")).toBe(0);

    expect(computeFootballSide(393, 400, "mobile")).toBeCloseTo(361.56, 2);
    expect(computeFootballSide(600, 600, "mobile")).toBe(480);
    expect(computeFootballSide(0, 400, "mobile")).toBe(0);
  });

  it("getFootballParticleCount respects 600 px desktop threshold and 1600 mobile count", () => {
    expect(getFootballParticleCount(599, "desktop")).toBe(2600);
    expect(getFootballParticleCount(600, "desktop")).toBe(3200);
    expect(getFootballParticleCount(721, "desktop")).toBe(3200);
    expect(getFootballParticleCount(361, "mobile")).toBe(1600);
    expect(getFootballParticleCount(700, "mobile")).toBe(1600);
  });

  it("getFootballDotHalfSize scales linearly from 1.2 at 400 to 2.2 at 900, clamped and monotonic", () => {
    expect(getFootballDotHalfSize(200)).toBe(1.2);
    expect(getFootballDotHalfSize(400)).toBe(1.2);
    expect(getFootballDotHalfSize(650)).toBeCloseTo(1.7, 5);
    expect(getFootballDotHalfSize(900)).toBe(2.2);
    expect(getFootballDotHalfSize(1200)).toBe(2.2);

    const sizes = [300, 400, 500, 600, 720, 850, 900, 1000];
    for (let i = 1; i < sizes.length; i++) {
      expect(getFootballDotHalfSize(sizes[i])).toBeGreaterThanOrEqual(
        getFootballDotHalfSize(sizes[i - 1])
      );
    }
  });
});
