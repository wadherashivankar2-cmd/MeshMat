import { describe, expect, it } from "vitest";
import { SAMPLE_NEUTRAL_XI } from "../neutral-squad";
import { NATURAL_ZONES, effectiveAttributes, toEnginePlayer, zoneFit } from "./index";

describe("D6c-fix Neutral Squad Versatility (canAlsoPlay)", () => {
  it("Ashley Cole from SAMPLE_NEUTRAL_XI has zero zone penalty in LW zone and nonzero penalty in RW zone", () => {
    const coleRaw = SAMPLE_NEUTRAL_XI.find((p) => p.id === "ply_05" || p.name === "Ashley Cole");
    expect(coleRaw).toBeDefined();
    expect(coleRaw?.canAlsoPlay).toEqual(["LW", "LM"]);

    const coleEngine = toEnginePlayer(coleRaw);
    expect(coleEngine.warnings).toEqual([]);

    const lwZone = NATURAL_ZONES.LW[0];
    const rwZone = NATURAL_ZONES.RW[0];

    const fitLw = zoneFit(coleEngine.value, lwZone);
    const effLw = effectiveAttributes(coleEngine.value, lwZone);
    expect(fitLw.isNatural).toBe(true);
    expect(fitLw.penalty).toBe(0);
    expect(effLw.value.penalty).toBe(0);

    const fitRw = zoneFit(coleEngine.value, rwZone);
    const effRw = effectiveAttributes(coleEngine.value, rwZone);
    expect(fitRw.isNatural).toBe(false);
    expect(fitRw.penalty).toBeGreaterThan(0);
    expect(effRw.value.penalty).toBeGreaterThan(0);
  });
});
