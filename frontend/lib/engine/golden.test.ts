import { describe, expect, it } from "vitest";
import golden from "./__golden__/golden.json";
import {
  CONFIG_VERSION,
  ENGINE_CONFIG,
  buildOpponentEnginePlayer,
  evaluateAllLanes,
  evaluatePass,
  evaluateShot,
  evaluateSimulateShot,
  mapManagerToPlaystyle,
  mulberry32,
  resolveEvent,
  resolvePassAttempt,
  resolveShotAttempt,
  toEngineTeam,
  type EnginePlayer,
  type PitchPlayer,
} from "./index";
import { SAMPLE_NEUTRAL_XI } from "../neutral-squad";
import { getOpponent11 } from "../opponent-shapes";

const FORMATIONS = ["4-3-3", "4-4-2", "4-2-3-1", "3-5-2", "5-4-1", "4-1-2-3"] as const;
const PLAYSTYLES = ["tiki_taka", "gegenpressing", "counter_attack", "low_block"] as const;
const MANAGERS = ["Pep Guardiola", "Brian Clough", "José Mourinho", "Ralf Rangnick"] as const;
const PASS_TYPES = ["pass", "throughBall", "longBall", "cross"] as const;

type GoldenLane = {
  targetId: string;
  probability: number;
  tier: string;
  unlocked: boolean;
  reasons: string[];
};

const GOLDEN = golden as {
  configVersion: string;
  calibration: {
    shortPct: number;
    mediumPct: number;
    longPct: number;
    throughPct: number;
    shotPct: number;
    penaltyPct: number;
  };
  demoSeeds: Array<{
    seed: number;
    passSuccess: boolean;
    passInterceptorId: string | null;
    shotOutcome: string;
  }>;
  shots: Record<
    string,
    {
      probability: number;
      saveProbability: number;
      tier: string;
      unlocked: boolean;
      reasons: string[];
    }
  >;
  lanes: Record<string, Record<string, GoldenLane[]>>;
};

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

function runMC(seed: number, probFn: (rng: () => number) => number): number {
  const rng = mulberry32(seed);
  let ok = 0;
  for (let i = 0; i < 20_000; i++) {
    if (resolveEvent(probFn(rng), rng).value.success) ok += 1;
  }
  return (ok / 20_000) * 100;
}

describe("Engine Golden Regression Freeze", () => {
  const userPlayersPct = SAMPLE_NEUTRAL_XI.map((p) => ({
    ...p,
    x: p.pitchX ?? 50,
    y: p.pitchY ?? 50,
  }));
  const oppPlayersPct = getOpponent11("4_4_2");

  it("matches frozen CONFIG_VERSION and 6 calibration Monte Carlo numbers to 1e-9", () => {
    expect(CONFIG_VERSION).toBe(GOLDEN.configVersion);

    const cm: PitchPlayer = { player: avgPlayer("cm", "CM"), x: 45, y: 34 };
    const gk: PitchPlayer = { player: strongOpp("gk", "GK"), x: 103, y: 34 };

    const shortPct = runMC(101, (rng) => {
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
      return evaluatePass(cm, recv, [def], { passType: "pass" }).value.successProbability;
    });
    const mediumPct = runMC(202, (rng) => {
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
      return evaluatePass(cm, recv, [def], { passType: "pass" }).value.successProbability;
    });
    const longPct = runMC(303, (rng) => {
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
      return evaluatePass(cm, recv, [def], { passType: "longBall" }).value.successProbability;
    });
    const throughPct = runMC(404, (rng) => {
      const passer: PitchPlayer = { player: avgPlayer("am", "AM"), x: 60, y: 34 };
      const recv: PitchPlayer = {
        player: avgPlayer("st", "ST"),
        x: 78 + rng() * 8,
        y: 26 + rng() * 16,
      };
      const cb1: PitchPlayer = {
        player: strongOpp("cb1", "CB"),
        x: recv.x + 2,
        y: recv.y + (rng() - 0.5) * 5,
      };
      const dm: PitchPlayer = {
        player: strongOpp("dm1", "DM"),
        x: 70,
        y: 34 + (rng() - 0.5) * 6,
      };
      return evaluatePass(passer, recv, [cb1, dm], { passType: "throughBall" }).value
        .successProbability;
    });
    const shotPct = runMC(505, (rng) => {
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
    const penaltyPct = runMC(606, () => {
      const shooter: PitchPlayer = { player: avgPlayer("st_p", "ST"), x: 94, y: 34 };
      return evaluateShot(shooter, gk, [], { isPenalty: true }).value.successProbability;
    });

    expect(Math.abs(shortPct - GOLDEN.calibration.shortPct)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(mediumPct - GOLDEN.calibration.mediumPct)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(longPct - GOLDEN.calibration.longPct)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(throughPct - GOLDEN.calibration.throughPct)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(shotPct - GOLDEN.calibration.shotPct)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(penaltyPct - GOLDEN.calibration.penaltyPct)).toBeLessThanOrEqual(1e-9);
  });

  it("matches frozen Seed XI 1,056 lane groups (4 deliveries) and 192 shot evaluations to 1e-9", () => {
    const userTeam = toEngineTeam(userPlayersPct, { isOpponent: false }).value;
    const oppTeam = toEngineTeam(oppPlayersPct, {
      isOpponent: true,
      opponentStrength: "Strong",
    }).value;

    for (const holder of userTeam) {
      const mates = userTeam.filter((p) => p.player.id !== holder.player.id);
      for (const formation of FORMATIONS) {
        for (const playstyle of PLAYSTYLES) {
          for (const manager of MANAGERS) {
            const key = `${holder.player.id}|${formation}|${playstyle}|${manager}`;
            const expectedByType = GOLDEN.lanes[key];
            expect(expectedByType, key).toBeDefined();
            const mgrStyle = mapManagerToPlaystyle(manager).value;

            for (const passType of PASS_TYPES) {
              const actual = evaluateAllLanes(holder, mates, oppTeam, {
                passType,
                formation,
                playstyle: mgrStyle,
                secondaryPlaystyle: playstyle,
                secondaryPlaystyleWeight: ENGINE_CONFIG.adapter.secondaryPlaystyleWeight,
              }).value;
              const expected = expectedByType[passType];
              expect(actual.length, `${key}:${passType}`).toBe(expected.length);
              for (let i = 0; i < actual.length; i++) {
                expect(actual[i].targetId).toBe(expected[i].targetId);
                expect(
                  Math.abs(actual[i].evaluation.successProbability - expected[i].probability),
                  `${key}:${passType}:${actual[i].targetId}`
                ).toBeLessThanOrEqual(1e-9);
                expect(actual[i].evaluation.riskTier).toBe(expected[i].tier);
                expect(actual[i].evaluation.unlocked).toBe(expected[i].unlocked);
                expect(actual[i].evaluation.reasons.slice(0, 3).map((r) => r.key)).toEqual(
                  expected[i].reasons
                );
              }
            }
          }
        }
      }
    }

    for (const shooterId of ["ply_09", "ply_11"] as const) {
      for (const formation of FORMATIONS) {
        for (const playstyle of PLAYSTYLES) {
          for (const manager of MANAGERS) {
            const key = `${shooterId}|${formation}|${playstyle}|${manager}`;
            const expected = GOLDEN.shots[key];
            expect(expected, key).toBeDefined();
            const actual = evaluateSimulateShot({
              userPlayers: userPlayersPct,
              opponentPlayers: oppPlayersPct,
              ballHolderId: shooterId,
              squadFormation: formation,
              playstyle,
              selectedManager: manager,
              opponentStrength: "Strong",
            }).value;
            expect(
              Math.abs(actual.evaluation.successProbability - expected.probability),
              key
            ).toBeLessThanOrEqual(1e-9);
            expect(
              Math.abs(actual.evaluation.saveProbability - expected.saveProbability),
              key
            ).toBeLessThanOrEqual(1e-9);
            expect(actual.evaluation.riskTier).toBe(expected.tier);
            expect(actual.evaluation.unlocked).toBe(expected.unlocked);
            expect(actual.evaluation.reasons.slice(0, 3).map((r) => r.key)).toEqual(
              expected.reasons
            );
          }
        }
      }
    }
  });

  it("matches frozen resolveEvent outcomes for seeds 1..50 on the demo setup", () => {
    expect(GOLDEN.demoSeeds).toHaveLength(50);
    for (const exp of GOLDEN.demoSeeds) {
      const passRes = resolvePassAttempt({
        userPlayers: userPlayersPct,
        opponentPlayers: oppPlayersPct,
        fromId: "ply_06",
        toId: "ply_09",
        passType: "pass",
        squadFormation: "4-3-3",
        selectedManager: "Pep Guardiola",
        playstyle: "tiki_taka",
        passRisk: "balanced",
        tempo: "normal",
        opponentStrength: "Strong",
        playSeed: exp.seed,
        stepIndex: 0,
      }).value;
      const shotRes = resolveShotAttempt({
        userPlayers: userPlayersPct,
        opponentPlayers: oppPlayersPct,
        ballHolderId: "ply_09",
        squadFormation: "4-3-3",
        selectedManager: "Pep Guardiola",
        playstyle: "tiki_taka",
        opponentStrength: "Strong",
        playSeed: exp.seed,
        stepIndex: 1,
      }).value;
      expect(passRes.success, `seed ${exp.seed} passSuccess`).toBe(exp.passSuccess);
      expect(passRes.interceptor?.id ?? null, `seed ${exp.seed} passInterceptor`).toBe(
        exp.passInterceptorId
      );
      expect(shotRes.outcome, `seed ${exp.seed} shotOutcome`).toBe(exp.shotOutcome);
    }
  });
});
