import { describe, expect, it } from "vitest";
import { POSITION_BASELINES, POSITION_CODES } from "./index";

describe("D6c-fix Composure Baseline Ordering", () => {
  it("GK composure baseline is strictly lowest of all 15 positions (no ties)", () => {
    expect(POSITION_CODES).toHaveLength(15);
    const gkComposure = POSITION_BASELINES.GK.composure;
    for (const pos of POSITION_CODES) {
      if (pos === "GK") continue;
      expect(gkComposure).toBeLessThan(POSITION_BASELINES[pos].composure);
    }
  });

  it("DM and CM composure baselines are both in the top three of all 15 positions", () => {
    const sorted = [...POSITION_CODES].sort(
      (a, b) => POSITION_BASELINES[b].composure - POSITION_BASELINES[a].composure
    );
    const topThreeCutoff = POSITION_BASELINES[sorted[2]].composure;

    const strictlyAboveDm = POSITION_CODES.filter(
      (p) => POSITION_BASELINES[p].composure > POSITION_BASELINES.DM.composure
    ).length;
    const strictlyAboveCm = POSITION_CODES.filter(
      (p) => POSITION_BASELINES[p].composure > POSITION_BASELINES.CM.composure
    ).length;

    expect(POSITION_BASELINES.DM.composure).toBeGreaterThanOrEqual(topThreeCutoff);
    expect(POSITION_BASELINES.CM.composure).toBeGreaterThanOrEqual(topThreeCutoff);
    expect(strictlyAboveDm).toBeLessThan(3);
    expect(strictlyAboveCm).toBeLessThan(3);
  });
});
