import { describe, expect, it } from "vitest";
import { computeLaneArrowGeometry } from "./arrowGeometry";

describe("computeLaneArrowGeometry", () => {
  it("shortens shaft by 2 * (radius + 2) and places tip at (radius + 2) from target", () => {
    const holder = { x: 100, y: 200 };
    const target = { x: 400, y: 200 };
    const tokenRadius = 18;
    const geom = computeLaneArrowGeometry({
      holder,
      target,
      tokenRadius,
      pitchWidthPx: 1366,
      kind: "primary",
    });

    expect(geom.visible).toBe(true);
    const centerDist = Math.hypot(target.x - holder.x, target.y - holder.y);
    const trimmedDist = Math.hypot(geom.x2 - geom.x1, geom.y2 - geom.y1);
    expect(Math.abs(trimmedDist - (centerDist - 2 * (tokenRadius + 2)))).toBeLessThanOrEqual(0.5);

    const tipDistToTarget = Math.hypot(geom.x2 - target.x, geom.y2 - target.y);
    expect(Math.abs(tipDistToTarget - (tokenRadius + 2))).toBeLessThanOrEqual(0.5);

    expect(geom.strokeWidth).toBe(1.5);
    expect(geom.headLength).toBeCloseTo(9, 5);
    expect(geom.headWidth).toBeCloseTo(6, 5);
  });

  it("clamps head length to 7 at narrow widths and 11 at wide widths", () => {
    const narrow = computeLaneArrowGeometry({
      holder: { x: 0, y: 0 },
      target: { x: 200, y: 0 },
      tokenRadius: 12,
      pitchWidthPx: 393,
      kind: "secondary",
    });
    expect(narrow.headLength).toBe(7);
    expect(narrow.strokeWidth).toBe(1);

    const wide = computeLaneArrowGeometry({
      holder: { x: 0, y: 0 },
      target: { x: 500, y: 0 },
      tokenRadius: 23,
      pitchWidthPx: 2200,
      kind: "drag_preview",
    });
    expect(wide.headLength).toBe(11);
    expect(wide.strokeWidth).toBe(1.5);
  });

  it("handles diagonal and vertical passes accurately", () => {
    const radius = 18;
    const diag = computeLaneArrowGeometry({
      holder: { x: 100, y: 100 },
      target: { x: 300, y: 250 },
      tokenRadius: radius,
      pitchWidthPx: 1366,
      kind: "primary",
    });
    expect(diag.visible).toBe(true);
    const diagCenter = Math.hypot(200, 150);
    const diagTrimmed = Math.hypot(diag.x2 - diag.x1, diag.y2 - diag.y1);
    expect(Math.abs(diagTrimmed - (diagCenter - 2 * (radius + 2)))).toBeLessThanOrEqual(0.5);
    expect(Math.abs(Math.hypot(diag.x2 - 300, diag.y2 - 250) - (radius + 2))).toBeLessThanOrEqual(0.5);

    const vert = computeLaneArrowGeometry({
      holder: { x: 250, y: 400 },
      target: { x: 250, y: 120 },
      tokenRadius: radius,
      pitchWidthPx: 1366,
      kind: "secondary",
    });
    expect(vert.visible).toBe(true);
    expect(vert.x1).toBeCloseTo(250, 5);
    expect(vert.x2).toBeCloseTo(250, 5);
    const vertTrimmed = Math.hypot(vert.x2 - vert.x1, vert.y2 - vert.y1);
    expect(Math.abs(vertTrimmed - (280 - 2 * (radius + 2)))).toBeLessThanOrEqual(0.5);
    expect(Math.abs(Math.hypot(vert.x2 - 250, vert.y2 - 120) - (radius + 2))).toBeLessThanOrEqual(0.5);
  });

  it("handles zero-length input safely without NaN", () => {
    const zero = computeLaneArrowGeometry({
      holder: { x: 150, y: 150 },
      target: { x: 150, y: 150 },
      tokenRadius: 18,
      pitchWidthPx: 1366,
      kind: "primary",
    });
    expect(zero.visible).toBe(false);
    expect(Number.isNaN(zero.x1)).toBe(false);
    expect(Number.isNaN(zero.y1)).toBe(false);
    expect(Number.isNaN(zero.x2)).toBe(false);
    expect(Number.isNaN(zero.y2)).toBe(false);
    expect(zero.headPoints).toEqual([]);
  });
});

