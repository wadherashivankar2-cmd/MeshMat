import { describe, expect, it } from "vitest";
import { normalizeSimulateScenario, REMOVED_SCENARIO_IDS } from "./scenario";

describe("normalizeSimulateScenario", () => {
  it("maps removed scenario ids to open_play", () => {
    for (const id of REMOVED_SCENARIO_IDS) {
      expect(normalizeSimulateScenario(id)).toBe("open_play");
    }
    expect(normalizeSimulateScenario("throw_in")).toBe("open_play");
    expect(normalizeSimulateScenario("free_kick")).toBe("open_play");
  });

  it("maps empty/nullish values to open_play", () => {
    expect(normalizeSimulateScenario(undefined)).toBe("open_play");
    expect(normalizeSimulateScenario(null)).toBe("open_play");
    expect(normalizeSimulateScenario("")).toBe("open_play");
  });

  it("leaves open_play and other valid scenario ids unchanged", () => {
    expect(normalizeSimulateScenario("open_play")).toBe("open_play");
    expect(normalizeSimulateScenario("corner")).toBe("corner");
    expect(normalizeSimulateScenario("penalty")).toBe("penalty");
  });
});

