import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  buildFootballLines,
  computeFootballSide,
  createParticles,
  getFootballDotHalfSize,
  isSettled,
  sampleFootballTargets,
  spacingForSize,
  step,
  themeGrey,
  type PointerState,
} from "./football-particles";

function relativeLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(hexA: string, hexB: string): number {
  const la = relativeLuminance(hexA);
  const lb = relativeLuminance(hexB);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

describe("football-particles", () => {
  it("sampleFootballTargets is deterministic, inside circle, and yields 2000-3200 dots at size 800", () => {
    const a = sampleFootballTargets(800);
    const b = sampleFootballTargets(800);
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThanOrEqual(2000);
    expect(a.length).toBeLessThanOrEqual(3200);
    expect(sampleFootballTargets(0)).toEqual([]);

    const r = 0.47 * 800;
    for (const p of a) {
      expect(Math.hypot(p.tx - 400, p.ty - 400)).toBeLessThanOrEqual(r + 0.01);
      expect(p.size).toBe(a[0].size);
    }

    expect(buildFootballLines(800).length).toBeGreaterThan(0);
  });

  it("has exact D5 symmetry (72 deg rotation and vertical mirror within 0.6 px) at sizes 400 and 800", () => {
    for (const size of [400, 800]) {
      const targets = sampleFootballTargets(size);
      const cx = size / 2;
      const cy = size / 2;
      const cos72 = Math.cos((2 * Math.PI) / 5);
      const sin72 = Math.sin((2 * Math.PI) / 5);

      for (const p of targets) {
        const dx = p.tx - cx;
        const dy = p.ty - cy;

        // 72-degree rotation
        const rx = cx + dx * cos72 - dy * sin72;
        const ry = cy + dx * sin72 + dy * cos72;
        let minRotDist = Infinity;
        for (const q of targets) {
          const d = Math.hypot(q.tx - rx, q.ty - ry);
          if (d < minRotDist) minRotDist = d;
        }
        expect(minRotDist).toBeLessThanOrEqual(0.6);

        // Mirror about vertical axis x = cx
        const mx = cx - dx;
        const my = p.ty;
        let minMirrorDist = Infinity;
        for (const q of targets) {
          const d = Math.hypot(q.tx - mx, q.ty - my);
          if (d < minMirrorDist) minMirrorDist = d;
        }
        expect(minMirrorDist).toBeLessThanOrEqual(0.6);
      }
    }
  });

  it("places outer ring dots at spacing within 10% of target", () => {
    const size = 800;
    const spacing = spacingForSize(size);
    const targets = sampleFootballTargets(size, spacing);
    const r = 0.47 * size;
    const ringPoints = targets
      .filter((p) => Math.abs(Math.hypot(p.tx - 400, p.ty - 400) - r) < 0.5)
      .map((p) => ({
        ...p,
        angle: Math.atan2(p.tx - 400, -(p.ty - 400)),
      }))
      .sort((a, b) => a.angle - b.angle);

    expect(ringPoints.length).toBeGreaterThan(100);
    for (let i = 1; i < ringPoints.length; i++) {
      const dist = Math.hypot(
        ringPoints[i].tx - ringPoints[i - 1].tx,
        ringPoints[i].ty - ringPoints[i - 1].ty
      );
      expect(dist).toBeGreaterThanOrEqual(spacing * 0.9);
      expect(dist).toBeLessThanOrEqual(spacing * 1.1);
    }
  });

  it("themeGrey returns neutral greys with >= 3:1 contrast against real dark and light backgrounds", () => {
    expect(themeGrey("dark")).toBe("#a3a3a3");
    expect(themeGrey("light")).toBe("#525252");
    expect(themeGrey("vibrant")).toBe("#a3a3a3");
    expect(themeGrey(null)).toBe("#a3a3a3");

    const themeCss = fs.readFileSync(path.resolve(__dirname, "../../app/theme.css"), "utf8");
    const darkBlock = themeCss.match(/:root,\s*\[data-theme="dark"\]\s*\{([\s\S]*?)\}/)?.[1] ?? "";
    const lightBlock = themeCss.match(/\[data-theme="light"\]\s*\{([\s\S]*?)\}/)?.[1] ?? "";
    const darkBg = darkBlock.match(/--bg:\s*(#[0-9a-fA-F]{6})/)?.[1];
    const lightBg = lightBlock.match(/--bg:\s*(#[0-9a-fA-F]{6})/)?.[1];

    expect(darkBg).toBeTruthy();
    expect(lightBg).toBeTruthy();
    expect(contrastRatio(themeGrey("dark"), darkBg!)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(themeGrey("light"), lightBg!)).toBeGreaterThanOrEqual(3);
  });

  it("repulsion moves particles away and isSettled is false while displaced", () => {
    const targets = sampleFootballTargets(400);
    const particles = createParticles(targets);
    const pointer: PointerState = { x: 200, y: 200, active: true };

    expect(isSettled(particles, { x: 0, y: 0, active: false })).toBe(true);

    for (let i = 0; i < 12; i++) {
      step(particles, pointer, 16.667, { footballSize: 400 });
    }

    const displaced = particles.some((p) => Math.hypot(p.x - p.tx, p.y - p.ty) > 3);
    expect(displaced).toBe(true);
    expect(isSettled(particles, pointer)).toBe(false);

    const released: PointerState = { x: 200, y: 200, active: false };
    expect(isSettled(particles, released)).toBe(false);
  });

  it("settles within a bounded number of steps after pointer leaves and returns within 1px", () => {
    const targets = sampleFootballTargets(400);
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
