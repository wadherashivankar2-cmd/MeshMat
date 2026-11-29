import fs from "node:fs";
import path from "node:path";
import {
  ENGINE_CONFIG,
  applyScenarioPositions,
  buildOpponentEnginePlayer,
  evaluatePass,
  evaluateShot,
  evaluateSimulateShot,
  mulberry32,
  resolveEvent,
  toEngineTeam,
  type EnginePlayer,
  type PitchPlayer,
} from "../../frontend/lib/engine/index";
import { SAMPLE_NEUTRAL_XI } from "../../frontend/lib/neutral-squad";
import { getOpponent11, type OpponentStrength } from "../../frontend/lib/opponent-shapes";

const TRIALS = 20_000;

interface CellStats {
  n: number;
  k: number;
  rate: number;
  ci_low: number;
  ci_high: number;
}

function makeEnginePlayer(id: string, position: string): EnginePlayer {
  return {
    id,
    name: `${position}_${id}`,
    position,
    canAlsoPlay: [],
    role: "None",
    strengths: [],
    weaknesses: [],
    preferredFoot: "Right",
  };
}

function makeOpponent(
  id: string,
  position: string,
  strength: OpponentStrength
): EnginePlayer {
  return buildOpponentEnginePlayer({ id, number: 5, position }, strength).value;
}

function runMC(seed: number, probFn: (rng: () => number) => number): number {
  const rng = mulberry32(seed);
  let ok = 0;
  for (let i = 0; i < TRIALS; i++) {
    const p = probFn(rng);
    if (resolveEvent(p, rng).value.success) ok += 1;
  }
  return ok / TRIALS;
}

function samplePassDist(rng: () => number): { dist: number; passType: "pass" | "longBall" } {
  const u = rng();
  if (u < 0.27) return { dist: 3 + rng() * 7, passType: "pass" }; // 0-10m
  if (u < 0.70) return { dist: 10 + rng() * 10, passType: "pass" }; // 10-20m
  if (u < 0.88) return { dist: 20 + rng() * 10, passType: "pass" }; // 20-30m
  if (u < 0.94) return { dist: 30 + rng() * 10, passType: "longBall" }; // 30-40m
  return { dist: 40 + rng() * 14, passType: "longBall" }; // 40+m
}

function evalCellPassDist(
  minD: number,
  maxD: number,
  passType: "pass" | "longBall",
  laneDefProb: number,
  strength: OpponentStrength,
  seed: number
): number {
  const cm: PitchPlayer = { player: makeEnginePlayer("cm", "CM"), x: 42, y: 34 };
  const oppDef = makeOpponent("def", "DM", strength);
  return runMC(seed, (rng) => {
    const dist = minD + rng() * (maxD - minD);
    const angle = (rng() - 0.5) * 1.1;
    const recv: PitchPlayer = {
      player: makeEnginePlayer("recv", dist > 30 ? "RW" : "CM"),
      x: Math.min(100, cm.x + dist * Math.cos(angle)),
      y: Math.max(4, Math.min(64, cm.y + dist * Math.sin(angle))),
    };
    const underPress = rng() < ENGINE_CONFIG.probability.laneContext.underPressureRate;
    const pressDist = underPress ? 1.0 + rng() * 4.5 : 8.0 + rng() * 6.0;
    const presser: PitchPlayer = {
      player: oppDef,
      x: underPress ? cm.x + pressDist : cm.x - pressDist,
      y: underPress ? cm.y + (rng() - 0.5) * 2.0 : cm.y + 8.0,
    };
    const defs: PitchPlayer[] = [presser];
    const laneProb =
      laneDefProb >= 0
        ? laneDefProb
        : ENGINE_CONFIG.probability.laneContext.laneDefenderRateByDelivery[passType];
    if (rng() < laneProb) {
      defs.push({
        player: oppDef,
        x: (cm.x + recv.x) / 2,
        y: (cm.y + recv.y) / 2 + (rng() - 0.5) * 2.5,
      });
    }
    return evaluatePass(cm, recv, defs, { passType }).value.successProbability;
  });
}

function evalCellThroughBall(strength: OpponentStrength, seed: number): number {
  const am: PitchPlayer = { player: makeEnginePlayer("am", "AM"), x: 60, y: 34 };
  const cbProto = makeOpponent("cb", "CB", strength);
  const dmProto = makeOpponent("dm", "DM", strength);
  const laneProb = ENGINE_CONFIG.probability.laneContext.laneDefenderRateByDelivery.throughBall;
  return runMC(seed, (rng) => {
    const recv: PitchPlayer = {
      player: makeEnginePlayer("st", "ST"),
      x: 78 + rng() * 10,
      y: 22 + rng() * 24,
    };
    const cb: PitchPlayer = {
      player: makeEnginePlayer("cb_off", "CB"),
      x: recv.x + 3.0,
      y: recv.y + (rng() < 0.5 ? 6 : -6),
    };
    const defs: PitchPlayer[] = [
      { ...cb, player: cbProto },
    ];
    if (rng() < laneProb) {
      defs.push({
        player: dmProto,
        x: 70,
        y: (34 + recv.y) / 2 + (rng() - 0.5) * 2.0,
      });
    }
    return evaluatePass(am, recv, defs, { passType: "throughBall" }).value.successProbability;
  });
}

function evalCellCross(strength: OpponentStrength, seed: number): number {
  const cbProto = makeOpponent("cb", "CB", strength);
  return runMC(seed, (rng) => {
    const winger: PitchPlayer = {
      player: makeEnginePlayer("rw", "RW"),
      x: 84 + rng() * 14,
      y: rng() < 0.5 ? 4 + rng() * 8 : 56 + rng() * 8,
    };
    const st: PitchPlayer = {
      player: makeEnginePlayer("st", "ST"),
      x: 92 + rng() * 8,
      y: 28 + rng() * 12,
    };
    const cb1: PitchPlayer = {
      player: cbProto,
      x: (winger.x + st.x) / 2,
      y: (winger.y + st.y) / 2 + (rng() - 0.5) * 3,
    };
    const cb2: PitchPlayer = {
      player: cbProto,
      x: st.x + 1.5,
      y: st.y + (rng() - 0.5) * 4,
    };
    return evaluatePass(winger, st, [cb1, cb2], { passType: "cross" }).value.successProbability;
  });
}

function evalCellThird(
  xMin: number,
  xMax: number,
  pressRate: number,
  laneDefBoost: number,
  strength: OpponentStrength,
  seed: number
): number {
  const oppDef = makeOpponent("def", "CM", strength);
  return runMC(seed, (rng) => {
    const px = xMin + rng() * (xMax - xMin);
    const py = 12 + rng() * 44;
    const passer: PitchPlayer = { player: makeEnginePlayer("p", "CM"), x: px, y: py };
    const { dist, passType } =
      xMin >= 35 && xMax <= 70
        ? { dist: 10 + rng() * 13.5, passType: "pass" as const }
        : xMax <= 35 && rng() < 0.105
          ? { dist: 32 + rng() * 18, passType: "longBall" as const }
          : samplePassDist(rng);
    const angle = (rng() - 0.5) * 1.4;
    const recv: PitchPlayer = {
      player: makeEnginePlayer("r", "CM"),
      x: Math.max(4, Math.min(101, px + dist * Math.cos(angle))),
      y: Math.max(4, Math.min(64, py + dist * Math.sin(angle))),
    };
    const underPress = rng() < pressRate;
    const pressDist = underPress ? 1.0 + rng() * 4.5 : 8.0 + rng() * 6.0;
    const presser: PitchPlayer = {
      player: oppDef,
      x: underPress ? px + pressDist : px - pressDist,
      y: underPress ? py : py + 8.0,
    };
    const defs: PitchPlayer[] = [presser];
    const baseLaneProb = ENGINE_CONFIG.probability.laneContext.laneDefenderRateByDelivery[passType];
    if (rng() < Math.min(0.85, Math.max(0.02, baseLaneProb + laneDefBoost))) {
      defs.push({
        player: oppDef,
        x: (px + recv.x) / 2,
        y: (py + recv.y) / 2 + (rng() - 0.5) * 2.5,
      });
    }
    return evaluatePass(passer, recv, defs, { passType }).value.successProbability;
  });
}

function evalCellPressure(
  underPressure: boolean,
  strength: OpponentStrength,
  seed: number
): number {
  const oppDef = makeOpponent("def", "CM", strength);
  return runMC(seed, (rng) => {
    const passer: PitchPlayer = { player: makeEnginePlayer("p", "CM"), x: 50, y: 34 };
    const { dist, passType } = samplePassDist(rng);
    const angle = (rng() - 0.5) * 1.2;
    const recv: PitchPlayer = {
      player: makeEnginePlayer("r", "CM"),
      x: Math.max(4, Math.min(101, 50 + dist * Math.cos(angle))),
      y: Math.max(4, Math.min(64, 34 + dist * Math.sin(angle))),
    };
    const pressDist = underPressure ? 1.2 + rng() * 4.2 : 8.5 + rng() * 5.0;
    const defs: PitchPlayer[] = [
      {
        player: oppDef,
        x: underPressure ? 50 + pressDist : 50 - pressDist,
        y: underPressure ? 34 : 42,
      },
    ];
    const laneProb = ENGINE_CONFIG.probability.laneContext.laneDefenderRateByDelivery[passType];
    if (rng() < laneProb) {
      defs.push({
        player: oppDef,
        x: (50 + recv.x) / 2,
        y: (34 + recv.y) / 2 + (rng() - 0.5) * 2.5,
      });
    }
    return evaluatePass(passer, recv, defs, { passType }).value.successProbability;
  });
}

function evalCellShotDist(
  minD: number,
  maxD: number,
  coneProb: number,
  strength: OpponentStrength,
  seed: number
): number {
  const gk: PitchPlayer = { player: makeOpponent("gk", "GK", strength), x: 103.5, y: 34 };
  const cbProto = makeOpponent("cb", "CB", strength);
  return runMC(seed, (rng) => {
    const dist = minD + rng() * (maxD - minD);
    const angle = (rng() - 0.5) * 1.1; // roughly +/- 31 deg from center
    const sx = Math.max(65, Math.min(103, 105 - dist * Math.cos(angle)));
    const sy = Math.max(6, Math.min(62, 34 + dist * Math.sin(angle)));
    const shooter: PitchPlayer = { player: makeEnginePlayer("st", "ST"), x: sx, y: sy };
    const defs: PitchPlayer[] = [];
    if (rng() < coneProb) {
      defs.push({
        player: cbProto,
        x: (sx + 105) / 2,
        y: (sy + 34) / 2 + (rng() - 0.5) * 2.0,
      });
    }
    return evaluateShot(shooter, gk, defs).value.successProbability;
  });
}

function evalCellShotAngle(
  bucket: "0-10deg" | "10-20deg" | "20+deg",
  strength: OpponentStrength,
  seed: number
): number {
  const gk: PitchPlayer = { player: makeOpponent("gk", "GK", strength), x: 103.5, y: 34 };
  const cbProto = makeOpponent("cb", "CB", strength);
  return runMC(seed, (rng) => {
    let sx = 92;
    let sy = 34;
    if (bucket === "0-10deg") {
      sx = 90 + rng() * 12;
      sy = rng() < 0.5 ? 10 + rng() * 8 : 50 + rng() * 8;
    } else if (bucket === "10-20deg") {
      sx = 80 + rng() * 9;
      sy = 22 + rng() * 24;
    } else {
      sx = 90 + rng() * 10;
      sy = 26 + rng() * 16;
    }
    const shooter: PitchPlayer = { player: makeEnginePlayer("st", "ST"), x: sx, y: sy };
    const defs: PitchPlayer[] =
      rng() < 0.45
        ? [{ player: cbProto, x: (sx + 105) / 2, y: (sy + 34) / 2 + (rng() - 0.5) * 2.0 }]
        : [];
    return evaluateShot(shooter, gk, defs).value.successProbability;
  });
}

function evalPenalty(strength: OpponentStrength, seed: number): number {
  const gk: PitchPlayer = { player: makeOpponent("gk", "GK", strength), x: 104, y: 34 };
  const st: PitchPlayer = { player: makeEnginePlayer("st", "ST"), x: 94, y: 34 };
  return runMC(seed, () => evaluateShot(st, gk, [], { isPenalty: true }).value.successProbability);
}

function evalFkDist(minD: number, maxD: number, strength: OpponentStrength, seed: number): number {
  const gk: PitchPlayer = { player: makeOpponent("gk", "GK", strength), x: 103.5, y: 34 };
  const wallProto = makeOpponent("wall", "CB", strength);
  return runMC(seed, (rng) => {
    const dist = minD + rng() * (maxD - minD);
    const sy = 26 + rng() * 16;
    const dx = Math.sqrt(Math.max(1, dist * dist - (sy - 34) * (sy - 34)));
    const sx = 105 - dx;
    const shooter: PitchPlayer = { player: makeEnginePlayer("am", "AM"), x: sx, y: sy };
    const ux = (105 - sx) / dist;
    const uy = (34 - sy) / dist;
    const perpX = -uy;
    const perpY = ux;
    const wallCenterX = sx + ux * 9.15;
    const wallCenterY = sy + uy * 9.15;
    const wall: PitchPlayer[] = [0, 1, 2, 3].map((i) => ({
      player: wallProto,
      x: wallCenterX + perpX * ((i - 1.5) * 0.9),
      y: wallCenterY + perpY * ((i - 1.5) * 0.9),
    }));
    return evaluateShot(shooter, gk, wall, { isFreeKick: true }).value.successProbability;
  });
}

function evalSeededXILong35(strength: OpponentStrength): number {
  const userPlayers = SAMPLE_NEUTRAL_XI.map((p) => ({
    ...p,
    x: p.pitchX ?? 50,
    y: p.pitchY ?? 50,
  }));
  const oppRaw = getOpponent11("4_4_2");
  const userTeam = toEngineTeam(userPlayers, { isOpponent: false }).value;
  const oppTeam = toEngineTeam(oppRaw, {
    isOpponent: true,
    opponentStrength: strength,
  }).value;
  const holder = userTeam.find((p) => p.player.id === "ply_06")!;
  const teammates = userTeam.filter((p) => p.player.id !== holder.player.id);
  const probs: number[] = [];
  for (const mate of teammates) {
    const res = evaluatePass(holder, mate, oppTeam, {
      passType: "pass",
      formation: "4-3-3",
      playstyle: "possession",
    }).value;
    if (res.distanceM > 35) probs.push(res.successProbability);
  }
  return probs.reduce((a, b) => a + b, 0) / probs.length;
}

function evalScenarioFkShot(strength: OpponentStrength): number {
  const userPlayers = SAMPLE_NEUTRAL_XI.map((p) => ({
    ...p,
    x: p.pitchX ?? 50,
    y: p.pitchY ?? 50,
  }));
  const oppRaw = getOpponent11("4_4_2");
  const fkPos = applyScenarioPositions(userPlayers, oppRaw, "ply_10", "free_kick");
  return evaluateSimulateShot({
    userPlayers: fkPos.userPlayers,
    opponentPlayers: fkPos.opponentPlayers,
    ballHolderId: "ply_10",
    squadFormation: "4-3-3",
    opponentStrength: strength,
    selectedManager: "Brian Clough",
    isFreeKick: true,
  }).value.evaluation.successProbability;
}

function fmtPct(v: number): string {
  return `${(v * 100).toFixed(2)}%`;
}

function main() {
  const ratesArgIdx = process.argv.indexOf("--rates");
  const ratesPath =
    ratesArgIdx >= 0 && process.argv[ratesArgIdx + 1]
      ? path.resolve(process.argv[ratesArgIdx + 1])
      : path.resolve(__dirname, "output/base_rates.json");
  const raw = JSON.parse(fs.readFileSync(ratesPath, "utf-8"));

  const rows: Array<{
    cell: string;
    data: CellStats;
    avgRate: number;
    strongRate: number;
  }> = [
    {
      cell: "pass: 0-10m",
      data: raw.passes.by_distance["0-10m"],
      avgRate: evalCellPassDist(3, 10, "pass", -1, "Average", 101),
      strongRate: evalCellPassDist(3, 10, "pass", -1, "Strong", 101),
    },
    {
      cell: "pass: 10-20m",
      data: raw.passes.by_distance["10-20m"],
      avgRate: evalCellPassDist(10, 20, "pass", -1, "Average", 102),
      strongRate: evalCellPassDist(10, 20, "pass", -1, "Strong", 102),
    },
    {
      cell: "pass: 20-30m",
      data: raw.passes.by_distance["20-30m"],
      avgRate: evalCellPassDist(20, 30, "pass", -1, "Average", 103),
      strongRate: evalCellPassDist(20, 30, "pass", -1, "Strong", 103),
    },
    {
      cell: "pass: 30-40m",
      data: raw.passes.by_distance["30-40m"],
      avgRate: evalCellPassDist(30, 40, "longBall", -1, "Average", 104),
      strongRate: evalCellPassDist(30, 40, "longBall", -1, "Strong", 104),
    },
    {
      cell: "pass: 40+m",
      data: raw.passes.by_distance["40+m"],
      avgRate: evalCellPassDist(40, 55, "longBall", -1, "Average", 105),
      strongRate: evalCellPassDist(40, 55, "longBall", -1, "Strong", 105),
    },
    {
      cell: "pass: through_ball",
      data: raw.passes.by_technique.through_ball,
      avgRate: evalCellThroughBall("Average", 106),
      strongRate: evalCellThroughBall("Strong", 106),
    },
    {
      cell: "pass: cross",
      data: raw.passes.by_technique.cross,
      avgRate: evalCellCross("Average", 107),
      strongRate: evalCellCross("Strong", 107),
    },
    {
      cell: "pass: own_third",
      data: raw.passes.by_third.own_third,
      avgRate: evalCellThird(8, 34, 0.12, 0.0, "Average", 108),
      strongRate: evalCellThird(8, 34, 0.12, 0.0, "Strong", 108),
    },
    {
      cell: "pass: mid_third",
      data: raw.passes.by_third.mid_third,
      avgRate: evalCellThird(35, 69, 0.16, 0.05, "Average", 109),
      strongRate: evalCellThird(35, 69, 0.16, 0.05, "Strong", 109),
    },
    {
      cell: "pass: att_third",
      data: raw.passes.by_third.att_third,
      avgRate: evalCellThird(70, 95, 0.31, 0.70, "Average", 110),
      strongRate: evalCellThird(70, 95, 0.31, 0.70, "Strong", 110),
    },
    {
      cell: "pass: under_pressure",
      data: raw.passes.by_pressure.under_pressure,
      avgRate: evalCellPressure(true, "Average", 111),
      strongRate: evalCellPressure(true, "Strong", 111),
    },
    {
      cell: "pass: not_under_pressure",
      data: raw.passes.by_pressure.not_under_pressure,
      avgRate: evalCellPressure(false, "Average", 112),
      strongRate: evalCellPressure(false, "Strong", 112),
    },
    {
      cell: "pass: seeded_XI_long>35m",
      data: raw.passes.long_over_35m,
      avgRate: evalSeededXILong35("Average"),
      strongRate: evalSeededXILong35("Strong"),
    },
    {
      cell: "shot: 0-10m",
      data: raw.shots.by_distance["0-10m"],
      avgRate: evalCellShotDist(4, 10, 0.35, "Average", 201),
      strongRate: evalCellShotDist(4, 10, 0.35, "Strong", 201),
    },
    {
      cell: "shot: 10-18m",
      data: raw.shots.by_distance["10-18m"],
      avgRate: evalCellShotDist(10, 18, 0.45, "Average", 202),
      strongRate: evalCellShotDist(10, 18, 0.45, "Strong", 202),
    },
    {
      cell: "shot: 18-25m",
      data: raw.shots.by_distance["18-25m"],
      avgRate: evalCellShotDist(18, 25, 0.55, "Average", 203),
      strongRate: evalCellShotDist(18, 25, 0.55, "Strong", 203),
    },
    {
      cell: "shot: 25+m",
      data: raw.shots.by_distance["25+m"],
      avgRate: evalCellShotDist(25, 34, 0.6, "Average", 204),
      strongRate: evalCellShotDist(25, 34, 0.6, "Strong", 204),
    },
    {
      cell: "shot: angle_0-10deg",
      data: raw.shots.by_angle["0-10deg"],
      avgRate: evalCellShotAngle("0-10deg", "Average", 205),
      strongRate: evalCellShotAngle("0-10deg", "Strong", 205),
    },
    {
      cell: "shot: angle_10-20deg",
      data: raw.shots.by_angle["10-20deg"],
      avgRate: evalCellShotAngle("10-20deg", "Average", 206),
      strongRate: evalCellShotAngle("10-20deg", "Strong", 206),
    },
    {
      cell: "shot: angle_20+deg",
      data: raw.shots.by_angle["20+deg"],
      avgRate: evalCellShotAngle("20+deg", "Average", 207),
      strongRate: evalCellShotAngle("20+deg", "Strong", 207),
    },
    {
      cell: "shot: penalty",
      data: raw.shots.penalties,
      avgRate: evalPenalty("Average", 208),
      strongRate: evalPenalty("Strong", 208),
    },
    {
      cell: "shot: fk_20-25m",
      data: raw.shots.free_kicks_by_distance["20-25m"],
      avgRate: evalFkDist(20, 25, "Average", 209),
      strongRate: evalFkDist(20, 25, "Strong", 209),
    },
    {
      cell: "shot: fk_25-30m",
      data: raw.shots.free_kicks_by_distance["25-30m"],
      avgRate: evalFkDist(25, 30, "Average", 210),
      strongRate: evalFkDist(25, 30, "Strong", 210),
    },
    {
      cell: "shot: fk_scenario_direct",
      data: raw.shots.free_kicks_overall,
      avgRate: evalScenarioFkShot("Average"),
      strongRate: evalScenarioFkShot("Strong"),
    },
    ...(raw.passes.long_by_band
      ? [
          {
            cell: "pass: avg_passers_by_band: 30-35m",
            data: raw.passes.long_by_band["30-35m"],
            avgRate: evalCellPassDist(30, 35, "longBall", -1, "Average", 113),
            strongRate: evalCellPassDist(30, 35, "longBall", -1, "Strong", 113),
          },
          {
            cell: "pass: avg_passers_by_band: 35-40m",
            data: raw.passes.long_by_band["35-40m"],
            avgRate: evalCellPassDist(35, 40, "longBall", -1, "Average", 114),
            strongRate: evalCellPassDist(35, 40, "longBall", -1, "Strong", 114),
          },
          {
            cell: "pass: avg_passers_by_band: 40-50m",
            data: raw.passes.long_by_band["40-50m"],
            avgRate: evalCellPassDist(40, 50, "longBall", -1, "Average", 115),
            strongRate: evalCellPassDist(40, 50, "longBall", -1, "Strong", 115),
          },
          {
            cell: "pass: avg_passers_by_band: 50+m",
            data: raw.passes.long_by_band["50+m"],
            avgRate: evalCellPassDist(50, 60, "longBall", -1, "Average", 116),
            strongRate: evalCellPassDist(50, 60, "longBall", -1, "Strong", 116),
          },
        ]
      : []),
  ];

  if (process.argv.includes("--json")) {
    const out = rows.map((r) => ({
      cell: r.cell,
      n: r.data.n,
      dataRate: r.data.rate,
      ciLow: r.data.ci_low,
      ciHigh: r.data.ci_high,
      avgRate: r.avgRate,
      strongRate: r.strongRate,
      inside: r.strongRate >= r.data.ci_low && r.strongRate <= r.data.ci_high,
    }));
    console.log(JSON.stringify(out, null, 2));
    return;
  }

  console.log(
    "Cell | n | Data Rate | 95% Wilson CI | Engine (Avg) | Engine (Strong) | Strong vs CI"
  );
  console.log(
    "---|---|---|---|---|---|---"
  );
  for (const r of rows) {
    const inside = r.strongRate >= r.data.ci_low && r.strongRate <= r.data.ci_high;
    console.log(
      `${r.cell} | ${r.data.n} | ${fmtPct(r.data.rate)} | [${fmtPct(r.data.ci_low)}, ${fmtPct(r.data.ci_high)}] | ${fmtPct(r.avgRate)} | ${fmtPct(r.strongRate)} | ${inside ? "INSIDE" : "OUTSIDE"}`
    );
  }
}

main();
