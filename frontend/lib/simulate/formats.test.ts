import { describe, expect, it } from "vitest";
import {
  FORMAT_REGISTRY,
  MATCH_FORMATS,
  getDefaultOpponentShapeId,
  getFormatConfig,
  getFormatOpponentShapes,
  normalizeMatchFormat,
} from "@/lib/formats";
import {
  applyFormatPassCalibration,
  applyFormatShotCalibration,
  getFormatOpponents,
  getFormatSeedSquad,
} from "./format-engine";
import type { PassEvaluation, ShotEvaluation } from "@/lib/engine";

describe("Unified Multi-Format Registry & Simulation Calibration", () => {
  it("defines 5v5, 7v7, 9v9, and 11v11 with exact dimensions, scales, and 3 formations each", () => {
    expect(MATCH_FORMATS).toEqual(["5v5", "7v7", "9v9", "11v11"]);
    expect(FORMAT_REGISTRY["5v5"].pitchWidthM).toBe(25);
    expect(FORMAT_REGISTRY["5v5"].pitchLengthM).toBe(40);
    expect(FORMAT_REGISTRY["5v5"].tokenScale).toBe(1.55);
    expect(FORMAT_REGISTRY["5v5"].maxEffectiveShotM).toBe(16);
    expect(FORMAT_REGISTRY["5v5"].gkBackPassOutlet).toBe(true);
    expect(FORMAT_REGISTRY["5v5"].formations.map((f) => f.id)).toEqual(["1-2-1", "2-2", "3-1"]);

    expect(FORMAT_REGISTRY["7v7"].pitchWidthM).toBe(40);
    expect(FORMAT_REGISTRY["7v7"].pitchLengthM).toBe(60);
    expect(FORMAT_REGISTRY["7v7"].tokenScale).toBe(1.3);
    expect(FORMAT_REGISTRY["7v7"].maxEffectiveShotM).toBe(22);
    expect(FORMAT_REGISTRY["7v7"].gkBackPassOutlet).toBe(true);
    expect(FORMAT_REGISTRY["7v7"].formations.map((f) => f.id)).toEqual(["2-3-1", "3-2-1", "2-1-2-1"]);

    expect(FORMAT_REGISTRY["9v9"].pitchWidthM).toBe(55);
    expect(FORMAT_REGISTRY["9v9"].pitchLengthM).toBe(75);
    expect(FORMAT_REGISTRY["9v9"].tokenScale).toBe(1.15);
    expect(FORMAT_REGISTRY["9v9"].maxEffectiveShotM).toBe(26);
    expect(FORMAT_REGISTRY["9v9"].formations.map((f) => f.id)).toEqual(["3-2-3", "3-3-2", "2-4-2"]);

    expect(FORMAT_REGISTRY["11v11"].pitchWidthM).toBe(68);
    expect(FORMAT_REGISTRY["11v11"].pitchLengthM).toBe(105);
    expect(FORMAT_REGISTRY["11v11"].tokenScale).toBe(1.0);
    expect(FORMAT_REGISTRY["11v11"].maxEffectiveShotM).toBe(30);
    expect(FORMAT_REGISTRY["11v11"].formations.map((f) => f.id)).toEqual(["4-3-3", "4-2-3-1", "3-5-2"]);
  });

  it("populates exact 5, 7, 9, and 11 starters and opponents per format and scopes opponent shapes", () => {
    for (const fmt of MATCH_FORMATS) {
      const cfg = getFormatConfig(fmt);
      expect(cfg.label).toBe(fmt);
      expect(cfg.subtitle).toBe(fmt);
      const seed = getFormatSeedSquad(fmt);
      const opps = getFormatOpponents(fmt, "4_4_2");
      expect(seed.starters).toHaveLength(cfg.playerCount);
      expect(opps).toHaveLength(cfg.playerCount);
      for (const form of cfg.formations) {
        expect(form.slots).toHaveLength(cfg.playerCount);
      }
      const shapes = getFormatOpponentShapes(fmt);
      expect(shapes.length).toBeGreaterThanOrEqual(3);
      expect(shapes.some((s) => s.id === getDefaultOpponentShapeId(fmt))).toBe(true);
      for (const shape of shapes) {
        expect(getFormatOpponents(fmt, shape.id)).toHaveLength(cfg.playerCount);
      }
    }
    expect(getFormatOpponentShapes("5v5").map((s) => s.name)).toEqual([
      "1-2-1 Diamond Press",
      "2-2 High Press",
      "3-1 Low Block",
    ]);
    expect(getFormatOpponentShapes("7v7").map((s) => s.name)).toEqual([
      "2-3-1 Balanced",
      "3-2-1 Mid Block",
      "2-1-2-1 Diamond",
    ]);
    expect(getFormatOpponentShapes("9v9").map((s) => s.name)).toEqual([
      "3-2-3 High Press",
      "3-3-2 Mid Block",
      "2-4-2 Compact",
    ]);
    expect(normalizeMatchFormat("unknown")).toBe("11v11");
  });

  it("calibrates shot xG distance decay per maxEffectiveShotM and leaves 11v11 identical", () => {
    const baseShot: ShotEvaluation = {
      successProbability: 0.45,
      saveProbability: 0.55,
      riskTier: "Fair",
      unlocked: true,
      distanceM: 18,
      angleRad: 0.3,
      defendersInCone: 1,
      reasons: [],
    };
    const identical11 = applyFormatShotCalibration(baseShot, { x: 80, y: 50 }, "11v11");
    expect(identical11.evaluation.successProbability).toBe(0.45);

    const close5v5 = applyFormatShotCalibration(baseShot, { x: 82, y: 50 }, "5v5");
    const far5v5 = applyFormatShotCalibration(baseShot, { x: 20, y: 50 }, "5v5");
    expect(close5v5.evaluation.successProbability).toBeGreaterThan(far5v5.evaluation.successProbability);
    expect(far5v5.evaluation.unlocked).toBe(false);
  });

  it("enables GK back-pass outlet in 5v5/7v7 and scales corridor interception & press decay", () => {
    const basePass: PassEvaluation = {
      successProbability: 0.78,
      interceptionProbability: 0.15,
      riskTier: "Fair",
      unlocked: false,
      distanceM: 15,
      laneWidthM: 6,
      defendersInLane: 0,
      offside: false,
      reasons: [],
    };

    const gkOutlet5v5 = applyFormatPassCalibration(
      basePass,
      { x: 35, y: 50, position: "FIXO" },
      { x: 8, y: 50, position: "GK" },
      [],
      "5v5"
    );
    expect(gkOutlet5v5.unlocked).toBe(true);
    expect(gkOutlet5v5.successProbability).toBeGreaterThan(0.85);

    const pressured5v5 = applyFormatPassCalibration(
      { ...basePass, unlocked: true },
      { x: 40, y: 50, position: "CM" },
      { x: 65, y: 50, position: "ST" },
      [{ x: 52, y: 50, position: "CB" }, { x: 42, y: 52, position: "CM" }],
      "5v5"
    );
    const pressured9v9 = applyFormatPassCalibration(
      { ...basePass, unlocked: true },
      { x: 40, y: 50, position: "CM" },
      { x: 65, y: 50, position: "ST" },
      [{ x: 52, y: 50, position: "CB" }, { x: 42, y: 52, position: "CM" }],
      "9v9"
    );
    expect(pressured5v5.successProbability).toBeLessThan(pressured9v9.successProbability);
  });
});
