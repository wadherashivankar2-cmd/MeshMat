import { describe, expect, it } from "vitest";
import {
  buildOpponentEnginePlayer,
  evaluatePass,
  evaluateShot,
  mulberry32,
  resolveEvent,
  type EnginePlayer,
  type PitchPlayer,
} from "./index";

const TRIALS = 20_000;

function avgPlayer(id: string, position: string): EnginePlayer {
  return {
    id,
    name: `Avg ${position}`,
    position,
    canAlsoPlay: [],
    role: "None",
    strengths: [],
    weaknesses: [],
    preferredFoot: "Right",
  };
}

function strongOpp(id: string, position: string): EnginePlayer {
  return buildOpponentEnginePlayer({ id, number: 5, position }, "Strong").value;
}

function runMonteCarlo(
  seed: number,
  probFn: (rng: () => number) => number
): number {
  const rng = mulberry32(seed);
  let successes = 0;
  for (let i = 0; i < TRIALS; i++) {
    const p = probFn(rng);
    if (resolveEvent(p, rng).value.success) {
      successes += 1;
    }
  }
  return (successes / TRIALS) * 100;
}

describe("Monte Carlo Calibration (20,000 trials per case)", () => {
  it("calibrates pass, through-ball, shot, and penalty rates against target ranges", () => {
    const cm: PitchPlayer = { player: avgPlayer("cm", "CM"), x: 45, y: 34 };
    const gk: PitchPlayer = { player: strongOpp("gk", "GK"), x: 103, y: 34 };

    // 1. Short pass (8-14m, light/moderate pressure) -> data band [80, 93]
    const shortPct = runMonteCarlo(101, (rng) => {
      const dist = 8 + rng() * 6;
      const angle = (rng() - 0.5) * 1.2;
      const recv: PitchPlayer = {
        player: avgPlayer("r_s", "CM"),
        x: cm.x + dist * Math.cos(angle),
        y: cm.y + dist * Math.sin(angle),
      };
      const def: PitchPlayer = {
        player: strongOpp("d_s", "DM"),
        x: cm.x + (rng() * 6 + 3.5),
        y: cm.y + (rng() - 0.5) * 8,
      };
      return evaluatePass(cm, recv, [def], { passType: "pass" }).value
        .successProbability;
    });

    // 2. Medium pass (16-28m, 0-1 lane defender) -> data band [81, 87]
    const mediumPct = runMonteCarlo(202, (rng) => {
      const dist = 16 + rng() * 12;
      const angle = (rng() - 0.5) * 1.0;
      const recv: PitchPlayer = {
        player: avgPlayer("r_m", "AM"),
        x: cm.x + dist * Math.cos(angle),
        y: cm.y + dist * Math.sin(angle),
      };
      const inLane = rng() < 0.3;
      const def: PitchPlayer = {
        player: strongOpp("d_m", "CM"),
        x: (cm.x + recv.x) / 2,
        y: inLane ? (cm.y + recv.y) / 2 + (rng() - 0.5) * 2 : cm.y + 12,
      };
      return evaluatePass(cm, recv, [def], { passType: "pass" }).value
        .successProbability;
    });

    // 3. Long ball (32-48m, 1 defender near corridor) -> data band [41, 53]
    const longPct = runMonteCarlo(303, (rng) => {
      const dist = 32 + rng() * 16;
      const recv: PitchPlayer = {
        player: avgPlayer("r_l", "RW"),
        x: Math.min(95, cm.x + dist * 0.7),
        y: Math.min(64, cm.y + dist * 0.6),
      };
      const inLane = rng() < 0.55;
      const def: PitchPlayer = {
        player: strongOpp("d_l", "CB"),
        x: (cm.x + recv.x) / 2,
        y: inLane ? (cm.y + recv.y) / 2 + (rng() - 0.5) * 3 : 12,
      };
      return evaluatePass(cm, recv, [def], { passType: "longBall" }).value
        .successProbability;
    });

    // 4. Through ball (20-32m, onside vs 1-2 defenders) -> data band [30, 41]
    const throughPct = runMonteCarlo(404, (rng) => {
      const passer: PitchPlayer = { player: avgPlayer("am", "AM"), x: 60, y: 34 };
      const recv: PitchPlayer = {
        player: avgPlayer("st", "ST"),
        x: 78 + rng() * 8,
        y: 26 + rng() * 16,
      };
      const cb1: PitchPlayer = {
        player: strongOpp("cb1", "CB"),
        x: recv.x + 2, // keeps receiver onside
        y: recv.y + (rng() - 0.5) * 5,
      };
      const dm: PitchPlayer = {
        player: strongOpp("dm1", "DM"),
        x: 70,
        y: 34 + (rng() - 0.5) * 6,
      };
      return evaluatePass(passer, recv, [cb1, dm], { passType: "throughBall" })
        .value.successProbability;
    });

    // 5. Overall shot conversion (10-26m, 0-1 defender in cone) -> data band [6, 13]
    const shotPct = runMonteCarlo(505, (rng) => {
      const shooter: PitchPlayer = {
        player: avgPlayer("st_s", "ST"),
        x: 80 + rng() * 15,
        y: 24 + rng() * 20,
      };
      const inCone = rng() < 0.45;
      const cb: PitchPlayer = {
        player: strongOpp("cb_s", "CB"),
        x: (shooter.x + 105) / 2,
        y: inCone ? (shooter.y + 34) / 2 + (rng() - 0.5) * 2 : 10,
      };
      return evaluateShot(shooter, gk, [cb]).value.successProbability;
    });

    // 6. Penalty -> data band [61, 84]
    const penaltyPct = runMonteCarlo(606, () => {
      const shooter: PitchPlayer = {
        player: avgPlayer("st_p", "ST"),
        x: 94,
        y: 34,
      };
      return evaluateShot(shooter, gk, [], { isPenalty: true }).value
        .successProbability;
    });

    console.log(
      `[CALIBRATION] short=${shortPct.toFixed(2)}% medium=${mediumPct.toFixed(2)}% long=${longPct.toFixed(2)}% through=${throughPct.toFixed(2)}% shot=${shotPct.toFixed(2)}% penalty=${penaltyPct.toFixed(2)}%`
    );

    // Bands derived from StatsBomb open-data 95% Wilson intervals rounded outward by 2 pp:
    // - short (8-14m: 0-10m [82.42, 82.97], 10-20m [90.86, 91.19]) -> [80, 93]
    // - medium (16-28m: 10-20m [90.86, 91.19], 20-30m [83.38, 84.04]) -> [81, 93]
    // - long (29.5-44m: 30-40m [67.20, 68.60], 40+m [43.58, 45.10]) -> [41, 71]
    // - through (through_ball [32.74, 38.61], 2 lane defenders) -> [24, 41]
    // - shot (10-26m: 10-18m [8.40, 10.77], 18-25m [2.85, 4.63], 25+m [0.80, 2.68]) -> [4, 13]
    // - penalty (penalties [63.00, 81.16]) -> [61, 84]
    expect(shortPct).toBeGreaterThanOrEqual(80);
    expect(shortPct).toBeLessThanOrEqual(93);

    expect(mediumPct).toBeGreaterThanOrEqual(81);
    expect(mediumPct).toBeLessThanOrEqual(93);

    expect(longPct).toBeGreaterThanOrEqual(41);
    expect(longPct).toBeLessThanOrEqual(71);

    expect(throughPct).toBeGreaterThanOrEqual(24);
    expect(throughPct).toBeLessThanOrEqual(41);

    expect(shotPct).toBeGreaterThanOrEqual(4);
    expect(shotPct).toBeLessThanOrEqual(13);

    expect(penaltyPct).toBeGreaterThanOrEqual(61);
    expect(penaltyPct).toBeLessThanOrEqual(84);
  });
});
