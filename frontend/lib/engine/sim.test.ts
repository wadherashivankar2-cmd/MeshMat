import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  ENGINE_CONFIG,
  POSITION_CODES,
  evaluateAllLanes,
  evaluatePass,
  evaluateShot,
  getFormationEffects,
  getPlaystyleEffects,
  mulberry32,
  resolveEvent,
  teamRating,
  type EnginePlayer,
  type PitchPlayer,
} from "./index";

const FC_PARAMS = { numRuns: 500, seed: 20261127 } as const;

function makePlayer(overrides: Partial<EnginePlayer> = {}): EnginePlayer {
  return {
    id: "p1",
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

describe("Rating Engine Simulation Maths (D1b)", () => {
  it("maps formations, playstyles, manager mindsets, and per-action teamRating", () => {
    const f352 = getFormationEffects("3-5-2");
    const f541 = getFormationEffects("5-4-1");
    expect(f352.warnings).toEqual([]);
    expect(f541.warnings).toEqual([]);
    expect(f352.value.midfieldCount).toBeGreaterThan(f541.value.midfieldCount);

    expect(getPlaystyleEffects("Brian Clough").value.playstyle).toBe("counter_attack");
    expect(getPlaystyleEffects("Pep Guardiola").value.playstyle).toBe("tiki_taka");
    expect(getPlaystyleEffects("José Mourinho").value.playstyle).toBe("low_block");
    expect(getPlaystyleEffects("Ralf Rangnick").value.playstyle).toBe("gegenpressing");

    const squad = POSITION_CODES.slice(0, 11).map((pos, idx) =>
      makePlayer({ id: `sq_${idx}`, position: pos })
    );
    const passMean = teamRating(squad, "pass");
    const shotMean = teamRating(squad, "shot");
    expect(passMean.value).toBeGreaterThan(0.01);
    expect(passMean.value).toBeLessThan(0.99);
    expect(shotMean.value).not.toBe(passMean.value);
  });

  it("property: raising passer passing never lowers success; raising opp interceptions never raises it; adding lane defender never raises it", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 40, max: 85 }),
        fc.integer({ min: 40, max: 85 }),
        fc.integer({ min: 15, max: 55 }),
        fc.integer({ min: 15, max: 55 }),
        (basePassing, baseIntercept, px, py) => {
          const passer: PitchPlayer = {
            player: makePlayer({
              id: "passer",
              position: "CM",
              explicitAttributes: { passing: basePassing },
            }),
            x: px,
            y: py,
          };
          const strongerPasser: PitchPlayer = {
            ...passer,
            player: {
              ...passer.player,
              explicitAttributes: { passing: Math.min(99, basePassing + 12) },
            },
          };
          const receiver: PitchPlayer = {
            player: makePlayer({ id: "recv", position: "AM" }),
            x: px + 18,
            y: Math.min(64, py + 6),
          };
          const laneDef: PitchPlayer = {
            player: makePlayer({
              id: "def1",
              position: "DM",
              explicitAttributes: { interceptions: baseIntercept },
            }),
            x: px + 9,
            y: Math.min(64, py + 3),
          };
          const strongerDef: PitchPlayer = {
            ...laneDef,
            player: {
              ...laneDef.player,
              explicitAttributes: { interceptions: Math.min(99, baseIntercept + 15) },
            },
          };

          const baseEval = evaluatePass(passer, receiver, [laneDef]);
          const highPassEval = evaluatePass(strongerPasser, receiver, [laneDef]);
          const highIntEval = evaluatePass(passer, receiver, [strongerDef]);
          const extraDefEval = evaluatePass(passer, receiver, [
            laneDef,
            {
              player: makePlayer({ id: "def2", position: "CB" }),
              x: px + 10,
              y: Math.min(64, py + 3.2),
            },
          ]);

          expect(highPassEval.value.successProbability).toBeGreaterThanOrEqual(
            baseEval.value.successProbability
          );
          expect(highIntEval.value.successProbability).toBeLessThanOrEqual(
            baseEval.value.successProbability
          );
          expect(extraDefEval.value.successProbability).toBeLessThanOrEqual(
            baseEval.value.successProbability
          );
          expect(baseEval.value.reasons.length).toBeLessThanOrEqual(3);
          expect(baseEval.value.successProbability).toBeGreaterThanOrEqual(
            ENGINE_CONFIG.probability.minProb
          );
          expect(baseEval.value.successProbability).toBeLessThanOrEqual(
            ENGINE_CONFIG.probability.maxProb
          );
        }
      ),
      FC_PARAMS
    );
  });

  it("role advantages: Ball Winner under heavy pressure >= baseline; Clinical Finisher > baseline ST; Speedster > baseline on through-ball", () => {
    const heavyDefender: PitchPlayer = {
      player: makePlayer({ id: "presser", position: "DM" }),
      x: 51.5,
      y: 34,
    };
    const recv: PitchPlayer = {
      player: makePlayer({ id: "recv", position: "AM" }),
      x: 68,
      y: 34,
    };

    const baselineCm: PitchPlayer = {
      player: makePlayer({ id: "cm_base", position: "CM", role: "None" }),
      x: 50,
      y: 34,
    };
    const ballWinnerCm: PitchPlayer = {
      player: makePlayer({ id: "cm_bw", position: "CM", role: "Ball Winner" }),
      x: 50,
      y: 34,
    };

    expect(
      evaluatePass(ballWinnerCm, recv, [heavyDefender]).value.successProbability
    ).toBeGreaterThanOrEqual(
      evaluatePass(baselineCm, recv, [heavyDefender]).value.successProbability
    );

    const gk: PitchPlayer = {
      player: makePlayer({ id: "gk", position: "GK" }),
      x: 103,
      y: 34,
    };
    const baseSt: PitchPlayer = {
      player: makePlayer({ id: "st_base", position: "ST", role: "None" }),
      x: 91,
      y: 34,
    };
    const finisherSt: PitchPlayer = {
      player: makePlayer({
        id: "st_fin",
        position: "ST",
        role: "Clinical Finisher",
      }),
      x: 91,
      y: 34,
    };

    expect(
      evaluateShot(finisherSt, gk, []).value.successProbability
    ).toBeGreaterThan(evaluateShot(baseSt, gk, []).value.successProbability);

    const playmaker: PitchPlayer = {
      player: makePlayer({ id: "pm", position: "AM", role: "Playmaker" }),
      x: 62,
      y: 34,
    };
    const baseRunner: PitchPlayer = {
      player: makePlayer({ id: "w_base", position: "LW", role: "None" }),
      x: 78,
      y: 22,
    };
    const speedsterRunner: PitchPlayer = {
      player: makePlayer({ id: "w_spd", position: "LW", role: "Speedster" }),
      x: 78,
      y: 22,
    };
    const cbDef: PitchPlayer = {
      player: makePlayer({ id: "cb", position: "CB" }),
      x: 82,
      y: 28,
    };

    expect(
      evaluatePass(playmaker, speedsterRunner, [cbDef], {
        passType: "throughBall",
      }).value.successProbability
    ).toBeGreaterThan(
      evaluatePass(playmaker, baseRunner, [cbDef], { passType: "throughBall" })
        .value.successProbability
    );
  });

  it("attacking 3-5-2 with possession unlocks more lanes than 5-4-1 low_block", () => {
    const holder: PitchPlayer = {
      player: makePlayer({ id: "h", position: "CM", role: "Playmaker" }),
      x: 48,
      y: 34,
    };
    const mates: PitchPlayer[] = [
      { player: makePlayer({ id: "m1", position: "LB" }), x: 40, y: 12 },
      { player: makePlayer({ id: "m2", position: "CM" }), x: 56, y: 24 },
      { player: makePlayer({ id: "m3", position: "AM" }), x: 66, y: 34 },
      { player: makePlayer({ id: "m4", position: "RM" }), x: 60, y: 54 },
      { player: makePlayer({ id: "m5", position: "ST" }), x: 78, y: 34 },
    ];
    const opps: PitchPlayer[] = [
      { player: makePlayer({ id: "o1", position: "DM" }), x: 58, y: 34 },
      { player: makePlayer({ id: "o2", position: "CM" }), x: 55, y: 26 },
      { player: makePlayer({ id: "o3", position: "CB" }), x: 72, y: 34 },
    ];

    const att352 = evaluateAllLanes(holder, mates, opps, {
      formation: "3-5-2",
      playstyle: "possession",
    });
    const def541 = evaluateAllLanes(holder, mates, opps, {
      formation: "5-4-1",
      playstyle: "low_block",
    });

    const unlocked352 = att352.value.filter((l) => l.evaluation.unlocked).length;
    const unlocked541 = def541.value.filter((l) => l.evaluation.unlocked).length;
    expect(unlocked352).toBeGreaterThan(unlocked541);
  });

  it("determinism: the same seed produces the exact same sequence and outcome", () => {
    const r1 = mulberry32(987654);
    const r2 = mulberry32(987654);
    for (let i = 0; i < 25; i++) {
      expect(resolveEvent(0.63, r1).value).toEqual(resolveEvent(0.63, r2).value);
    }
  });

  it("performance: evaluating all lanes for one step with 22 players takes under 3 ms on average", () => {
    const holder: PitchPlayer = {
      player: makePlayer({ id: "u0", position: "CM", role: "Playmaker" }),
      x: 48,
      y: 34,
    };
    const teammates: PitchPlayer[] = Array.from({ length: 10 }, (_, i) => ({
      player: makePlayer({
        id: `u${i + 1}`,
        position: POSITION_CODES[(i + 1) % POSITION_CODES.length],
      }),
      x: 20 + ((i * 7) % 70),
      y: 8 + ((i * 11) % 52),
    }));
    const defenders: PitchPlayer[] = Array.from({ length: 11 }, (_, i) => ({
      player: makePlayer({
        id: `d${i}`,
        position: POSITION_CODES[i % POSITION_CODES.length],
      }),
      x: 30 + ((i * 6) % 65),
      y: 6 + ((i * 9) % 56),
    }));

    // Warmup
    for (let i = 0; i < 20; i++) {
      evaluateAllLanes(holder, teammates, defenders);
    }

    const iterations = 200;
    const t0 = performance.now();
    for (let i = 0; i < iterations; i++) {
      evaluateAllLanes(holder, teammates, defenders);
    }
    const avgMs = (performance.now() - t0) / iterations;
    console.log(`[PERF] evaluateAllLanes (22 players): ${avgMs.toFixed(4)} ms/step`);
    expect(avgMs).toBeLessThan(3);
  });
});
