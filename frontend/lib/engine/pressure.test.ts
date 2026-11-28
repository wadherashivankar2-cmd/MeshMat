import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ENGINE_CONFIG,
  computePressureResistance,
  evaluatePass,
  type EnginePlayer,
  type PitchPlayer,
} from "./index";

function makePlayer(overrides: Partial<EnginePlayer> = {}): EnginePlayer {
  return {
    id: "p",
    name: "Test Player",
    position: "CM",
    canAlsoPlay: [],
    role: "None",
    strengths: [],
    weaknesses: [],
    preferredFoot: "Right",
    ...overrides,
  };
}

function makePassScenario(
  recvExplicit: Partial<Record<"composure" | "firstTouch" | "strength" | "positioning", number>>,
  markerDistM: number | null,
  recvPosition = "CM"
) {
  const passer: PitchPlayer = {
    player: makePlayer({ id: "passer", position: "CM" }),
    x: 42,
    y: 34,
  };
  const receiver: PitchPlayer = {
    player: makePlayer({
      id: "recv",
      position: recvPosition,
      explicitAttributes: recvExplicit,
    }),
    x: 68,
    y: 34,
  };
  const defenders: PitchPlayer[] =
    markerDistM === null
      ? []
      : [
          {
            player: makePlayer({ id: "marker", position: "CB" }),
            x: 68 + markerDistM,
            y: 34,
          },
        ];
  return evaluatePass(passer, receiver, defenders, { passType: "pass" }).value.successProbability;
}

describe("D6c Receiver Pressure Resistance", () => {
  it("(1) with a marker 1.5 m away, receiver composure 30 vs 90 changes pass probability by > 0.5 pp and < 3 pp", () => {
    const pLow = makePassScenario({ composure: 30, firstTouch: 70, strength: 70 }, 1.5);
    const pHigh = makePassScenario({ composure: 90, firstTouch: 70, strength: 70 }, 1.5);
    const diffPp = (pHigh - pLow) * 100;
    console.log(`[D6c PRESSURE] composure 30->90 @1.5m: ${diffPp.toFixed(3)} pp (${(pLow * 100).toFixed(2)}% -> ${(pHigh * 100).toFixed(2)}%)`);
    expect(pHigh).toBeGreaterThan(pLow);
    expect(diffPp).toBeGreaterThan(0.5);
    expect(diffPp).toBeLessThan(3);
  });

  it("(2a) with a marker 1.5 m away, receiver strength 30 vs 90 changes pass probability by > 0.5 pp and < 3 pp", () => {
    const pLow = makePassScenario({ composure: 70, firstTouch: 70, strength: 30 }, 1.5);
    const pHigh = makePassScenario({ composure: 70, firstTouch: 70, strength: 90 }, 1.5);
    const diffPp = (pHigh - pLow) * 100;
    console.log(`[D6c PRESSURE] strength 30->90 @1.5m: ${diffPp.toFixed(3)} pp (${(pLow * 100).toFixed(2)}% -> ${(pHigh * 100).toFixed(2)}%)`);
    expect(pHigh).toBeGreaterThan(pLow);
    expect(diffPp).toBeGreaterThan(0.5);
    expect(diffPp).toBeLessThan(3);
  });

  it("(2b) with a marker 1.5 m away, receiver firstTouch 30 vs 90 raises pass probability and its pressure-resistance term changes pass probability by > 0.5 pp and < 3 pp", () => {
    const pLowMarked = makePassScenario({ composure: 70, firstTouch: 30, strength: 70 }, 1.5);
    const pLowOpen = makePassScenario({ composure: 70, firstTouch: 30, strength: 70 }, null);
    const pHighMarked = makePassScenario({ composure: 70, firstTouch: 90, strength: 70 }, 1.5);
    const pHighOpen = makePassScenario({ composure: 70, firstTouch: 90, strength: 70 }, null);

    // Direct pass probability is higher for firstTouch 90 vs 30
    expect(pHighMarked).toBeGreaterThan(pLowMarked);

    // Marking penalty drop due to firstTouch pressure resistance (30 vs 90)
    const penaltyLowPp = (pLowOpen - pLowMarked) * 100;
    const penaltyHighPp = (pHighOpen - pHighMarked) * 100;
    const pressureTermDeltaPp = penaltyLowPp - penaltyHighPp;
    console.log(
      `[D6c PRESSURE] firstTouch 30->90 @1.5m marking penalty: ${penaltyLowPp.toFixed(3)} pp -> ${penaltyHighPp.toFixed(3)} pp (delta=${pressureTermDeltaPp.toFixed(3)} pp)`
    );
    expect(pressureTermDeltaPp).toBeGreaterThan(0.5);
    expect(pressureTermDeltaPp).toBeLessThan(3);
  });

  it("(2c) extreme (1,1,1) vs (99,99,99) at 0 m marker distance changes pass probability via pressure resistance by < 3 pp", () => {
    const pCfg = ENGINE_CONFIG.probability;
    // Varying composure & strength to extremes (holding firstTouch constant so recvSkillImpact is constant)
    const pMinCS = makePassScenario({ composure: 1, firstTouch: 70, strength: 1 }, 0);
    const pBaseCS = makePassScenario({ composure: 70, firstTouch: 70, strength: 70 }, 0);
    const pMaxCS = makePassScenario({ composure: 99, firstTouch: 70, strength: 99 }, 0);
    const spanCS = (pMaxCS - pMinCS) * 100;

    // Varying all three (composure, firstTouch, strength) to extremes and isolating marking penalty delta
    const pMinOpen = makePassScenario({ composure: 1, firstTouch: 1, strength: 1 }, null);
    const pMinMarked = makePassScenario({ composure: 1, firstTouch: 1, strength: 1 }, 0);
    const pMaxOpen = makePassScenario({ composure: 99, firstTouch: 99, strength: 99 }, null);
    const pMaxMarked = makePassScenario({ composure: 99, firstTouch: 99, strength: 99 }, 0);
    const penaltyMinPp = (pMinOpen - pMinMarked) * 100;
    const penaltyMaxPp = (pMaxOpen - pMaxMarked) * 100;
    const penaltySpanPp = penaltyMinPp - penaltyMaxPp;

    console.log(
      `[D6c PRESSURE] extremes @0m (cap=${pCfg.pressureResistanceCap}): comp+str span=${spanCS.toFixed(3)} pp (-${((pBaseCS - pMinCS) * 100).toFixed(3)}/+${((pMaxCS - pBaseCS) * 100).toFixed(3)}), all-3 marking penalty=${penaltyMinPp.toFixed(3)}->${penaltyMaxPp.toFixed(3)} pp (span=${penaltySpanPp.toFixed(3)} pp)`
    );
    expect(spanCS).toBeLessThan(3);
    expect(penaltySpanPp).toBeGreaterThan(0);
    expect(penaltySpanPp).toBeLessThan(3);
  });

  it("(3) no marker within pressureRadiusM: zero difference from pressure resistance", () => {
    for (const dist of [null, ENGINE_CONFIG.probability.pressureRadiusM + 0.5]) {
      const pCompLow = makePassScenario({ composure: 30, firstTouch: 70, strength: 70 }, dist);
      const pCompHigh = makePassScenario({ composure: 90, firstTouch: 70, strength: 70 }, dist);
      expect(pCompHigh).toBe(pCompLow);

      const pStrLow = makePassScenario({ composure: 70, firstTouch: 70, strength: 30 }, dist);
      const pStrHigh = makePassScenario({ composure: 70, firstTouch: 70, strength: 90 }, dist);
      expect(pStrHigh).toBe(pStrLow);
    }
  });

  it("(4) monotonic in composure, firstTouch, strength, and role pressureTolerance", () => {
    const levels = [20, 40, 60, 75, 90, 99];
    for (const attr of ["composure", "firstTouch", "strength"] as const) {
      let prevRes = -Infinity;
      let prevProb = -Infinity;
      for (const val of levels) {
        const attrs = { composure: 70, firstTouch: 70, strength: 70, [attr]: val };
        const res = computePressureResistance(0, attrs);
        const prob = makePassScenario(attrs, 1.5);
        expect(res).toBeGreaterThan(prevRes);
        expect(prob).toBeGreaterThan(prevProb);
        prevRes = res;
        prevProb = prob;
      }
    }

    // Role tolerance monotonicity even when combined with high attributes
    const baseRole = computePressureResistance(0, { composure: 95, firstTouch: 95, strength: 95 });
    const pressResRole = computePressureResistance(10, { composure: 95, firstTouch: 95, strength: 95 });
    expect(pressResRole).toBeGreaterThan(baseRole);
  });

  it("(5) GK receiver under pressure is less resistant than DM receiver with default attributes", () => {
    const passer: PitchPlayer = {
      player: makePlayer({ id: "passer", position: "CB" }),
      x: 30,
      y: 34,
    };
    const gkRecv: PitchPlayer = {
      player: makePlayer({ id: "gk", position: "GK" }),
      x: 10,
      y: 34,
    };
    const dmRecv: PitchPlayer = {
      player: makePlayer({ id: "dm", position: "DM" }),
      x: 45,
      y: 34,
    };
    const gkMarker: PitchPlayer = {
      player: makePlayer({ id: "m1", position: "ST" }),
      x: 11.5,
      y: 34,
    };
    const dmMarker: PitchPlayer = {
      player: makePlayer({ id: "m2", position: "ST" }),
      x: 46.5,
      y: 34,
    };

    const gkOpen = evaluatePass(passer, gkRecv, [], { passType: "pass" }).value.successProbability;
    const gkMarked = evaluatePass(passer, gkRecv, [gkMarker], { passType: "pass" }).value.successProbability;
    const dmOpen = evaluatePass(passer, dmRecv, [], { passType: "pass" }).value.successProbability;
    const dmMarked = evaluatePass(passer, dmRecv, [dmMarker], { passType: "pass" }).value.successProbability;

    const gkRes = computePressureResistance(0, { composure: 68, firstTouch: 45, strength: 45 });
    const dmRes = computePressureResistance(0, { composure: 72, firstTouch: 62, strength: 70 });
    expect(gkRes).toBeLessThan(dmRes);
    // GK suffers a strictly larger marking drop under a 1.5m marker than DM
    expect(gkOpen - gkMarked).toBeGreaterThan(dmOpen - dmMarked);
  });

  it("sanity: seed players file exists for versatility check", () => {
    const seedPath = path.resolve(__dirname, "../../../backend/seed/data/players.json");
    expect(fs.existsSync(seedPath)).toBe(true);
  });
});
