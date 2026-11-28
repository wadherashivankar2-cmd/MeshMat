import { describe, expect, it } from "vitest";
import {
  ATTRIBUTE_KEYS,
  ENGINE_CONFIG,
  OPPONENT_STRENGTHS,
  PLAYSTYLES,
  POSITION_CODES,
  applyScenarioPositions,
  createSeededRng,
  evaluatePass,
  evaluateShot,
  evaluateSimulateLanes,
  evaluateSimulateShot,
  getPositionBaseline,
  mulberry32,
  resolveEvent,
  resolvePassAttempt,
  resolveShotAttempt,
  type AnyAttributeKey,
  type DynamicZoneContext,
  type EnginePlayer,
  type PitchPlayer,
  type RiskTier,
} from "./index";

const SOAK_CASES = 20_000;

const FORMATIONS = Object.keys(ENGINE_CONFIG.formations);
const ROLES = Object.keys(ENGINE_CONFIG.roles);
const STRENGTHS = Object.keys(ENGINE_CONFIG.strengths);
const WEAKNESSES = Object.keys(ENGINE_CONFIG.weaknesses);
const MANAGERS = [
  "Brian Clough",
  "Pep Guardiola",
  "José Mourinho",
  "Ralf Rangnick",
] as const;
const PASS_TYPES = ["pass", "throughBall", "longBall", "cross"] as const;
const TEMPO_LABELS = ["controlled", "normal", "high"] as const;
const RISK_LABELS = ["safe", "balanced", "high"] as const;
const SCENARIOS = ["open_play", "throw_in", "free_kick"] as const;

const PITCH_L = ENGINE_CONFIG.pitch.lengthM;
const PITCH_W = ENGINE_CONFIG.pitch.widthM;

function pick<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function expectedTier(p: number): RiskTier {
  const t = ENGINE_CONFIG.probability.riskThresholds;
  if (p >= t.defensiveMin) return "Defensive";
  if (p >= t.fairMin) return "Fair";
  if (p >= t.riskyMin) return "Risky";
  return "Super Risky";
}

function randomCoords(
  rng: () => number,
  refPos?: { x: number; y: number }
): { x: number; y: number } {
  const mode = rng();
  if (refPos && mode < 0.12) {
    return { x: refPos.x, y: refPos.y };
  }
  if (mode < 0.24) {
    const corners = [
      { x: 0, y: 0 },
      { x: 0, y: PITCH_W },
      { x: PITCH_L, y: 0 },
      { x: PITCH_L, y: PITCH_W },
    ];
    return pick(rng, corners);
  }
  if (mode < 0.40) {
    const edge = Math.floor(rng() * 4);
    if (edge === 0) return { x: 0, y: rng() * PITCH_W };
    if (edge === 1) return { x: PITCH_L, y: rng() * PITCH_W };
    if (edge === 2) return { x: rng() * PITCH_L, y: 0 };
    return { x: rng() * PITCH_L, y: PITCH_W };
  }
  return { x: rng() * PITCH_L, y: rng() * PITCH_W };
}

function makeRandomEnginePlayer(
  rng: () => number,
  id: string,
  forcedPos?: string
): EnginePlayer {
  const position = forcedPos ?? pick(rng, POSITION_CODES);
  const canAlsoPlay =
    rng() < 0.5
      ? Array.from({ length: randInt(rng, 1, 3) }, () => pick(rng, POSITION_CODES))
      : [];
  const role = rng() < 0.65 ? pick(rng, ROLES) : "None";
  const strengths = rng() < 0.5 ? [pick(rng, STRENGTHS)] : [];
  const weaknesses = rng() < 0.4 ? [pick(rng, WEAKNESSES)] : [];

  let explicitAttributes: Partial<Record<AnyAttributeKey, number>> | undefined;
  const attrMode = rng();
  if (attrMode < 0.45) {
    explicitAttributes = {};
    for (const k of ATTRIBUTE_KEYS) {
      explicitAttributes[k] = randInt(rng, 1, 99);
    }
    if (rng() < 0.5) {
      explicitAttributes.offBallMovement = randInt(rng, 1, 99);
    }
  } else if (attrMode < 0.8) {
    explicitAttributes = {};
    const subsetCount = randInt(rng, 1, 8);
    for (let i = 0; i < subsetCount; i++) {
      const key = pick(rng, ATTRIBUTE_KEYS);
      explicitAttributes[key] = randInt(rng, 1, 99);
    }
    if (rng() < 0.4) {
      explicitAttributes.offBallMovement = randInt(rng, 1, 99);
    }
  }

  return {
    id,
    name: `P_${id}`,
    position,
    canAlsoPlay,
    role,
    strengths,
    weaknesses,
    preferredFoot: pick(rng, ["Right", "Left", "Both"]),
    ...(explicitAttributes ? { explicitAttributes } : {}),
  };
}

function buildPlayerPool(seed: number, count = 400): {
  outfield: EnginePlayer[];
  gks: EnginePlayer[];
} {
  const rng = createSeededRng(seed);
  const outfield: EnginePlayer[] = [];
  const gks: EnginePlayer[] = [];
  for (let i = 0; i < count; i++) {
    outfield.push(makeRandomEnginePlayer(rng, `pool_${i}`));
  }
  for (let i = 0; i < 40; i++) {
    gks.push(makeRandomEnginePlayer(rng, `gk_pool_${i}`, "GK"));
  }
  return { outfield, gks };
}

const POOL = buildPlayerPool(20260800);

function makeDefendersFromPool(
  rng: () => number,
  passerPos: { x: number; y: number },
  recvPos: { x: number; y: number }
): PitchPlayer[] {
  const mode = rng();
  if (mode < 0.15) return [];
  if (mode < 0.30) {
    const pos = randomCoords(rng, recvPos);
    return [{ player: pick(rng, POOL.gks), x: pos.x, y: pos.y }];
  }
  const count = mode < 0.45 ? 1 : mode < 0.60 ? 11 : randInt(rng, 2, 10);
  const defs: PitchPlayer[] = [];
  for (let i = 0; i < count; i++) {
    const pos =
      i === 0 && count === 11
        ? { x: PITCH_L - 1.5, y: PITCH_W / 2 }
        : randomCoords(rng, rng() < 0.5 ? passerPos : recvPos);
    defs.push({
      player: i === 0 && count === 11 ? pick(rng, POOL.gks) : pick(rng, POOL.outfield),
      x: pos.x,
      y: pos.y,
    });
  }
  return defs;
}

function checkReasons(
  reasons: Array<{ key: string; signedImpact: number; params: Record<string, string | number> }>,
  ctx: string
) {
  if (!Array.isArray(reasons) || reasons.length > 3) {
    throw new Error(`${ctx}: invalid reasons length`);
  }
  for (const r of reasons) {
    if (typeof r.key !== "string" || r.key.length === 0) {
      throw new Error(`${ctx}: invalid reason key`);
    }
    if (!Number.isFinite(r.signedImpact)) {
      throw new Error(`${ctx}: non-finite reason signedImpact`);
    }
    for (const [k, v] of Object.entries(r.params)) {
      if (v === undefined || (typeof v === "number" && !Number.isFinite(v))) {
        throw new Error(`${ctx}: invalid reason param ${k}=${String(v)}`);
      }
    }
  }
}

describe("D8b Engine Soak & Property Tests (20,000+ cases per property)", () => {
  it("Regression: empty userPlayers / 1-player squad / empty opponentPlayers in adapter never throws even on failed roll", () => {
    const shotEmpty = evaluateSimulateShot({
      userPlayers: [],
      opponentPlayers: [],
      ballHolderId: "missing",
      squadFormation: "4-3-3",
      opponentStrength: "Strong",
      selectedManager: "Pep Guardiola",
      playstyle: "tiki_taka",
    });
    expect(Number.isFinite(shotEmpty.value.evaluation.successProbability)).toBe(true);

    const shotEmptyUserWithOpps = resolveShotAttempt({
      userPlayers: [],
      opponentPlayers: [{ id: "cb1", number: 4, x: 80, y: 50, position: "CB" }],
      ballHolderId: "missing",
      squadFormation: "4-3-3",
      opponentStrength: "Strong",
      selectedManager: "Pep Guardiola",
      playstyle: "tiki_taka",
      playSeed: 16,
      stepIndex: 0,
    });
    expect(Number.isFinite(shotEmptyUserWithOpps.value.evaluation.successProbability)).toBe(true);

    // Check multiple seeds to guarantee both success=true and success=false paths run safely
    let sawFailedPass = false;
    for (let s = 1; s <= 20; s++) {
      const passEmptyUser = resolvePassAttempt({
        userPlayers: [],
        opponentPlayers: [{ id: "cb1", number: 4, x: 80, y: 50, position: "CB" }],
        fromId: "missing1",
        toId: "missing2",
        passType: "pass",
        squadFormation: "4-3-3",
        opponentStrength: "Strong",
        selectedManager: "Pep Guardiola",
        playstyle: "tiki_taka",
        passRisk: "balanced",
        tempo: "normal",
        playSeed: s,
        stepIndex: 0,
      });
      expect(Number.isFinite(passEmptyUser.value.evaluation.successProbability)).toBe(true);
      if (!passEmptyUser.value.success) {
        sawFailedPass = true;
        expect(passEmptyUser.value.interceptor).toBeNull();
      }
    }
    expect(sawFailedPass).toBe(true);
  });

  it(
    `Property 1 (${SOAK_CASES} cases): pass/throughBall/longBall/cross invariants, clamps, tiers, reasons, and deterministic resolution`,
    { timeout: 30_000 },
    () => {
      const rng = createSeededRng(20260801);
      const passClamp = ENGINE_CONFIG.probability.clamps.pass;
      let checked = 0;

      for (let i = 0; i < SOAK_CASES; i++) {
        const pCoords = randomCoords(rng);
        const rCoords = randomCoords(rng, pCoords);
        const passer: PitchPlayer = {
          player: pick(rng, POOL.outfield),
          x: pCoords.x,
          y: pCoords.y,
        };
        const receiver: PitchPlayer = {
          player: pick(rng, POOL.outfield),
          x: rCoords.x,
          y: rCoords.y,
        };
        const defenders = makeDefendersFromPool(rng, pCoords, rCoords);

        const passType = pick(rng, PASS_TYPES);
        const formation = rng() < 0.85 ? pick(rng, FORMATIONS) : undefined;
        const playstyle = rng() < 0.85 ? pick(rng, PLAYSTYLES) : undefined;
        const secondaryPlaystyle = rng() < 0.5 ? pick(rng, PLAYSTYLES) : undefined;
        const tempo = rng() < 0.8 ? rng() : undefined;
        const riskAppetite = rng() < 0.8 ? rng() : undefined;
        const scenario = pick(rng, SCENARIOS);

        const dynCtx: DynamicZoneContext | undefined =
          rng() < 0.45
            ? {
                ball: { x: pCoords.x, y: pCoords.y },
                phase: rng() < 0.5 ? "in_possession" : "out_of_possession",
                ownLineHeight: rng(),
                oppLineHeight: rng(),
                ownPlayers: [
                  { x: pCoords.x, y: pCoords.y, position: passer.player.position },
                  { x: rCoords.x, y: rCoords.y, position: receiver.player.position },
                ],
                oppPlayers: defenders.map((d) => ({
                  x: d.x,
                  y: d.y,
                  position: d.player.position,
                })),
              }
            : undefined;

        const v = evaluatePass(passer, receiver, defenders, {
          passType,
          formation,
          playstyle,
          secondaryPlaystyle,
          tempo,
          riskAppetite,
          noOffside: scenario === "throw_in",
          isCorner: scenario === "free_kick" && rng() < 0.3,
          isSetPiece: scenario !== "open_play",
          dynamicZone: dynCtx,
        }).value;

        if (
          !Number.isFinite(v.successProbability) ||
          !Number.isFinite(v.interceptionProbability) ||
          !Number.isFinite(v.distanceM) ||
          !Number.isFinite(v.laneWidthM) ||
          !Number.isFinite(v.defendersInLane) ||
          v.successProbability < passClamp.min ||
          v.successProbability > passClamp.max ||
          v.interceptionProbability < passClamp.min ||
          v.interceptionProbability > passClamp.max ||
          v.riskTier !== expectedTier(v.successProbability) ||
          typeof v.unlocked !== "boolean" ||
          typeof v.offside !== "boolean"
        ) {
          throw new Error(`Property 1 failed at case ${i}: ${JSON.stringify(v)}`);
        }
        checkReasons(v.reasons, `Property 1 case ${i}`);

        const seed = (i + 1) * 7919;
        const ev1 = resolveEvent(v.successProbability, mulberry32(seed)).value;
        const ev2 = resolveEvent(v.successProbability, mulberry32(seed)).value;
        if (
          ev1.success !== ev2.success ||
          ev1.roll !== ev2.roll ||
          typeof ev1.success !== "boolean" ||
          !Number.isFinite(ev1.roll)
        ) {
          throw new Error(`Property 1 resolution mismatch at case ${i}`);
        }
        checked += 1;
      }
      expect(checked).toBe(SOAK_CASES);
    }
  );

  it(
    `Property 2 (${SOAK_CASES} cases): shot (open play, header/corner, free kick, penalty) invariants, clamps, tiers, reasons, and determinism`,
    { timeout: 30_000 },
    () => {
      const rng = createSeededRng(20260802);
      const shotClamp = ENGINE_CONFIG.probability.clamps.shot;
      const fkClamp = ENGINE_CONFIG.probability.clamps.freeKick;
      let checked = 0;

      for (let i = 0; i < SOAK_CASES; i++) {
        const sCoords = randomCoords(rng);
        const gkCoords = randomCoords(rng, sCoords);
        const shooter: PitchPlayer = {
          player: pick(rng, POOL.outfield),
          x: sCoords.x,
          y: sCoords.y,
        };
        const gk: PitchPlayer = {
          player: pick(rng, POOL.gks),
          x: gkCoords.x,
          y: gkCoords.y,
        };
        const defenders = makeDefendersFromPool(rng, sCoords, { x: PITCH_L, y: PITCH_W / 2 });

        const modeRoll = rng();
        const isPenalty = modeRoll < 0.15;
        const isFreeKick = !isPenalty && modeRoll < 0.35;
        const isCorner = !isPenalty && !isFreeKick && rng() < 0.2;
        const bodyPart = rng() < 0.25 ? "head" : "foot";

        const dynCtx: DynamicZoneContext | undefined =
          rng() < 0.45
            ? {
                ball: { x: sCoords.x, y: sCoords.y },
                phase: rng() < 0.5 ? "in_possession" : "out_of_possession",
                ownLineHeight: rng(),
                oppLineHeight: rng(),
              }
            : undefined;

        const v = evaluateShot(shooter, gk, defenders, {
          formation: rng() < 0.85 ? pick(rng, FORMATIONS) : undefined,
          playstyle: rng() < 0.85 ? pick(rng, PLAYSTYLES) : undefined,
          secondaryPlaystyle: rng() < 0.5 ? pick(rng, PLAYSTYLES) : undefined,
          isPenalty,
          isFreeKick,
          isCorner,
          bodyPart,
          dynamicZone: dynCtx,
        }).value;

        const clamp = isFreeKick ? fkClamp : shotClamp;
        if (
          !Number.isFinite(v.successProbability) ||
          !Number.isFinite(v.saveProbability) ||
          !Number.isFinite(v.distanceM) ||
          !Number.isFinite(v.angleRad) ||
          !Number.isFinite(v.defendersInCone) ||
          v.successProbability < clamp.min ||
          v.successProbability > clamp.max ||
          v.saveProbability < clamp.min ||
          v.saveProbability > clamp.max ||
          v.riskTier !== expectedTier(v.successProbability) ||
          typeof v.unlocked !== "boolean"
        ) {
          throw new Error(`Property 2 failed at case ${i}: ${JSON.stringify(v)}`);
        }
        checkReasons(v.reasons, `Property 2 case ${i}`);

        const seed = (i + 1) * 104729;
        const ev1 = resolveEvent(v.successProbability, mulberry32(seed)).value;
        const ev2 = resolveEvent(v.successProbability, mulberry32(seed)).value;
        if (
          ev1.success !== ev2.success ||
          ev1.roll !== ev2.roll ||
          typeof ev1.success !== "boolean"
        ) {
          throw new Error(`Property 2 resolution mismatch at case ${i}`);
        }
        checked += 1;
      }
      expect(checked).toBe(SOAK_CASES);
    }
  );

  it(
    `Property 3 (${SOAK_CASES} cases): adapter & resolution with empty, 10, 11, 12 player squads, 0/1/11/GK-only defence, all managers/scenarios`,
    { timeout: 30_000 },
    () => {
      const rng = createSeededRng(20260803);
      const passClamp = ENGINE_CONFIG.probability.clamps.pass;
      const shotClamp = ENGINE_CONFIG.probability.clamps.shot;
      const fkClamp = ENGINE_CONFIG.probability.clamps.freeKick;
      let checked = 0;

      const rawPool = POOL.outfield.map((ep, idx) => ({
        id: `raw_${idx}`,
        name: ep.name,
        number: (idx % 99) + 1,
        position: ep.position,
        canAlsoPlay: ep.canAlsoPlay,
        significantFactor: ep.role,
        strengths: ep.strengths,
        weaknesses: ep.weaknesses,
        preferredFoot: ep.preferredFoot,
        ...(ep.explicitAttributes ? { explicitAttributes: ep.explicitAttributes } : {}),
        x: 50,
        y: 50,
      }));
      const rawGkPool = POOL.gks.map((ep, idx) => ({
        id: `raw_gk_${idx}`,
        name: ep.name,
        number: 1,
        position: "GK",
        canAlsoPlay: ep.canAlsoPlay,
        significantFactor: ep.role,
        strengths: ep.strengths,
        weaknesses: ep.weaknesses,
        preferredFoot: ep.preferredFoot,
        ...(ep.explicitAttributes ? { explicitAttributes: ep.explicitAttributes } : {}),
        x: 5,
        y: 50,
      }));

      const makeRawSquad = (count: number, gkOnly = false) => {
        const list = [];
        for (let idx = 0; idx < count; idx++) {
          const tpl = gkOnly || idx === 0 ? pick(rng, rawGkPool) : pick(rng, rawPool);
          const c = randomCoords(rng);
          list.push({
            ...tpl,
            id: `${gkOnly ? "g" : "p"}_${idx}`,
            x: (c.x / PITCH_L) * 100,
            y: (c.y / PITCH_W) * 100,
          });
        }
        return list;
      };

      for (let i = 0; i < SOAK_CASES; i++) {
        const sizeRoll = rng();
        const userCount =
          sizeRoll < 0.08 ? 0 : sizeRoll < 0.35 ? 10 : sizeRoll < 0.70 ? 11 : 12;
        const oppRoll = rng();
        const oppCount =
          oppRoll < 0.12 ? 0 : oppRoll < 0.25 ? 1 : oppRoll < 0.65 ? 10 : 11;
        const gkOnlyOpp = oppCount === 1 && rng() < 0.5;

        const rawUsers = makeRawSquad(userCount);
        const rawOpps = makeRawSquad(oppCount, gkOnlyOpp);

        const formation = pick(rng, FORMATIONS);
        const playstyle = pick(rng, PLAYSTYLES);
        const manager = pick(rng, MANAGERS);
        const tempo = pick(rng, TEMPO_LABELS);
        const passRisk = pick(rng, RISK_LABELS);
        const strength = pick(rng, OPPONENT_STRENGTHS);
        const scenario = pick(rng, SCENARIOS);
        const holderId = rawUsers[0]?.id ?? "missing";
        const targetId = rawUsers[1]?.id ?? holderId;

        const positioned = applyScenarioPositions(rawUsers, rawOpps, holderId, scenario);
        if (positioned.userPlayers.length !== userCount || positioned.opponentPlayers.length !== oppCount) {
          throw new Error(`Property 3 scenario count mismatch at ${i}`);
        }

        const seed = (i + 1) * 31337;
        const stepIndex = i % 7;

        const passType = rng() < 0.5 ? "pass" : "throughBall";
        const pRes1 = resolvePassAttempt({
          userPlayers: positioned.userPlayers,
          opponentPlayers: positioned.opponentPlayers,
          fromId: holderId,
          toId: targetId,
          passType,
          squadFormation: formation,
          opponentStrength: strength,
          selectedManager: manager,
          playstyle,
          passRisk,
          tempo,
          playSeed: seed,
          stepIndex,
          scenarioMode: scenario,
        }).value;
        const pRes2 = resolvePassAttempt({
          userPlayers: positioned.userPlayers,
          opponentPlayers: positioned.opponentPlayers,
          fromId: holderId,
          toId: targetId,
          passType,
          squadFormation: formation,
          opponentStrength: strength,
          selectedManager: manager,
          playstyle,
          passRisk,
          tempo,
          playSeed: seed,
          stepIndex,
          scenarioMode: scenario,
        }).value;

        if (
          pRes1.success !== pRes2.success ||
          pRes1.roll !== pRes2.roll ||
          !Number.isFinite(pRes1.evaluation.successProbability) ||
          pRes1.evaluation.successProbability < passClamp.min ||
          pRes1.evaluation.successProbability > passClamp.max ||
          pRes1.evaluation.riskTier !== expectedTier(pRes1.evaluation.successProbability) ||
          typeof pRes1.evaluation.unlocked !== "boolean"
        ) {
          throw new Error(`Property 3 pass failure at ${i}`);
        }
        checkReasons(pRes1.evaluation.reasons, `Property 3 pass ${i}`);

        const isFreeKick = scenario === "free_kick";
        const sRes1 = resolveShotAttempt({
          userPlayers: positioned.userPlayers,
          opponentPlayers: positioned.opponentPlayers,
          ballHolderId: holderId,
          squadFormation: formation,
          opponentStrength: strength,
          selectedManager: manager,
          playstyle,
          isFreeKick,
          playSeed: seed,
          stepIndex,
        }).value;
        const sRes2 = resolveShotAttempt({
          userPlayers: positioned.userPlayers,
          opponentPlayers: positioned.opponentPlayers,
          ballHolderId: holderId,
          squadFormation: formation,
          opponentStrength: strength,
          selectedManager: manager,
          playstyle,
          isFreeKick,
          playSeed: seed,
          stepIndex,
        }).value;

        const sClamp = isFreeKick ? fkClamp : shotClamp;
        if (
          sRes1.outcome !== sRes2.outcome ||
          sRes1.roll !== sRes2.roll ||
          !Number.isFinite(sRes1.evaluation.successProbability) ||
          sRes1.evaluation.successProbability < sClamp.min ||
          sRes1.evaluation.successProbability > sClamp.max ||
          sRes1.evaluation.riskTier !== expectedTier(sRes1.evaluation.successProbability) ||
          typeof sRes1.evaluation.unlocked !== "boolean"
        ) {
          throw new Error(`Property 3 shot failure at ${i}`);
        }
        checkReasons(sRes1.evaluation.reasons, `Property 3 shot ${i}`);

        if (i % 10 === 0) {
          const lanes = evaluateSimulateLanes({
            userPlayers: positioned.userPlayers,
            opponentPlayers: positioned.opponentPlayers,
            ballHolderId: holderId,
            squadFormation: formation,
            opponentStrength: strength,
            selectedManager: manager,
            playstyle,
            passRisk,
            tempo,
            passDelivery: pick(rng, ["auto", "feet", "through"]),
            scenarioMode: scenario,
          }).value;
          if (userCount < 2) {
            if (lanes.length !== 0) throw new Error(`Property 3 expected 0 lanes at ${i}`);
          } else {
            if (lanes.length < 2 || lanes.length > 5) {
              throw new Error(`Property 3 invalid lane count ${lanes.length} at ${i}`);
            }
            for (const lane of lanes) {
              if (
                !Number.isFinite(lane.evaluation.successProbability) ||
                lane.evaluation.successProbability < passClamp.min ||
                lane.evaluation.successProbability > passClamp.max ||
                lane.evaluation.riskTier !== expectedTier(lane.evaluation.successProbability) ||
                typeof lane.evaluation.unlocked !== "boolean"
              ) {
                throw new Error(`Property 3 lane invalid at ${i}`);
              }
              checkReasons(lane.evaluation.reasons, `Property 3 lane ${i}`);
            }
          }
        }
        checked += 1;
      }
      expect(checked).toBe(SOAK_CASES);
    }
  );

  it(
    `Property 4 (${SOAK_CASES} cases): uncalibrated per-term effects stay within documented 3 pp (0.03) cap`,
    { timeout: 30_000 },
    () => {
      const rng = createSeededRng(20260804);
      const CAP = 0.03 + 1e-6;
      let checked = 0;

      for (let i = 0; i < SOAK_CASES; i++) {
        const pCoords = randomCoords(rng);
        const rCoords = randomCoords(rng, pCoords);
        const recvPos = pick(rng, POSITION_CODES);
        const kind = i % 5;

        if (kind === 0) {
          const passer: PitchPlayer = {
            player: pick(rng, POOL.outfield),
            x: pCoords.x,
            y: pCoords.y,
          };
          const recv: PitchPlayer = {
            player: pick(rng, POOL.outfield),
            x: rCoords.x,
            y: rCoords.y,
          };
          const gk: PitchPlayer = {
            player: pick(rng, POOL.gks),
            x: PITCH_L - 1.5,
            y: PITCH_W / 2,
          };
          const defs = makeDefendersFromPool(rng, pCoords, rCoords);
          const dynCtx: DynamicZoneContext = {
            ball: { x: rng() * PITCH_L, y: rng() * PITCH_W },
            phase: rng() < 0.5 ? "in_possession" : "out_of_possession",
            ownLineHeight: rng(),
            oppLineHeight: rng(),
            ownPlayers: [{ x: pCoords.x, y: pCoords.y, position: passer.player.position }],
            oppPlayers: defs.map((d) => ({ x: d.x, y: d.y, position: d.player.position })),
          };
          const pt = pick(rng, PASS_TYPES);
          const pBase = evaluatePass(passer, recv, defs, { passType: pt }).value.successProbability;
          const pDyn = evaluatePass(passer, recv, defs, { passType: pt, dynamicZone: dynCtx })
            .value.successProbability;
          if (Math.abs(pDyn - pBase) > CAP) {
            throw new Error(`DynamicZone pass cap exceeded: ${Math.abs(pDyn - pBase)}`);
          }

          const sBase = evaluateShot(passer, gk, defs).value.successProbability;
          const sDyn = evaluateShot(passer, gk, defs, { dynamicZone: dynCtx }).value
            .successProbability;
          if (Math.abs(sDyn - sBase) > CAP) {
            throw new Error(`DynamicZone shot cap exceeded: ${Math.abs(sDyn - sBase)}`);
          }
        } else if (kind === 1) {
          const shooter: PitchPlayer = {
            player: pick(rng, POOL.outfield),
            x: pCoords.x,
            y: pCoords.y,
          };
          const gk: PitchPlayer = {
            player: pick(rng, POOL.gks),
            x: PITCH_L - 1.5,
            y: PITCH_W / 2,
          };
          const defs = makeDefendersFromPool(rng, pCoords, { x: PITCH_L, y: PITCH_W / 2 });
          const base = evaluateShot(shooter, gk, defs).value.successProbability;
          const withCtx = evaluateShot(shooter, gk, defs, {
            formation: pick(rng, FORMATIONS),
            playstyle: pick(rng, PLAYSTYLES),
            secondaryPlaystyle: pick(rng, PLAYSTYLES),
          }).value.successProbability;
          if (Math.abs(withCtx - base) > CAP) {
            throw new Error(`ShotContext cap exceeded: ${Math.abs(withCtx - base)}`);
          }
        } else if (kind === 2) {
          const passer: PitchPlayer = {
            player: pick(rng, POOL.outfield),
            x: pCoords.x,
            y: pCoords.y,
          };
          const makeRecv = (aerial: number): PitchPlayer => ({
            player: {
              id: `ae_r_${i}`,
              name: "Recv",
              position: recvPos,
              canAlsoPlay: [],
              role: "None",
              strengths: [],
              weaknesses: [],
              preferredFoot: "Right",
              explicitAttributes: { aerial },
            },
            x: rCoords.x,
            y: rCoords.y,
          });
          const pt = rng() < 0.5 ? "cross" : "longBall";
          const isCorner = rng() < 0.5;
          const aLow = evaluatePass(passer, makeRecv(1), [], { passType: pt, isCorner }).value
            .successProbability;
          const aHigh = evaluatePass(passer, makeRecv(99), [], { passType: pt, isCorner }).value
            .successProbability;
          if (Math.abs(aHigh - aLow) > CAP) {
            throw new Error(`Aerial cap exceeded: ${Math.abs(aHigh - aLow)}`);
          }
        } else if (kind === 3) {
          const passer: PitchPlayer = {
            player: pick(rng, POOL.outfield),
            x: pCoords.x,
            y: pCoords.y,
          };
          const makeRecv = (ob: number): PitchPlayer => ({
            player: {
              id: `ob_r_${i}`,
              name: "Recv",
              position: recvPos,
              canAlsoPlay: [],
              role: "None",
              strengths: [],
              weaknesses: [],
              preferredFoot: "Right",
              explicitAttributes: { offBallMovement: ob },
            },
            x: rCoords.x,
            y: rCoords.y,
          });
          const pt = rng() < 0.5 ? "pass" : "throughBall";
          const oLow = evaluatePass(passer, makeRecv(1), [], { passType: pt }).value
            .successProbability;
          const oHigh = evaluatePass(passer, makeRecv(99), [], { passType: pt }).value
            .successProbability;
          if (Math.abs(oHigh - oLow) > CAP) {
            throw new Error(`offBallMovement cap exceeded: ${Math.abs(oHigh - oLow)}`);
          }
        } else {
          const passer: PitchPlayer = {
            player: pick(rng, POOL.outfield),
            x: pCoords.x,
            y: pCoords.y,
          };
          const makeRecv = (val: number): PitchPlayer => ({
            player: {
              id: `pr_r_${i}`,
              name: "Recv",
              position: recvPos,
              canAlsoPlay: [],
              role: "None",
              strengths: [],
              weaknesses: [],
              preferredFoot: "Right",
              explicitAttributes: {
                composure: val,
                strength: val,
                firstTouch: getPositionBaseline(recvPos).attributes.firstTouch,
              },
            },
            x: rCoords.x,
            y: rCoords.y,
          });
          const markerPos = {
            x: rCoords.x + (rng() - 0.5) * 4,
            y: rCoords.y + (rng() - 0.5) * 4,
          };
          const marker: PitchPlayer = {
            player: pick(rng, POOL.outfield),
            x: markerPos.x,
            y: markerPos.y,
          };
          const rLow = evaluatePass(passer, makeRecv(1), [marker], { passType: "pass" }).value
            .successProbability;
          const rHigh = evaluatePass(passer, makeRecv(99), [marker], { passType: "pass" }).value
            .successProbability;
          if (Math.abs(rHigh - rLow) > CAP) {
            throw new Error(`pressureResistance cap exceeded: ${Math.abs(rHigh - rLow)}`);
          }

          const presserPos = {
            x: pCoords.x + (rng() - 0.5) * 4,
            y: pCoords.y + (rng() - 0.5) * 4,
          };
          const makePresser = (wr: number): PitchPlayer => ({
            player: {
              id: `wr_d_${i}`,
              name: "Presser",
              position: "CM",
              canAlsoPlay: [],
              role: "None",
              strengths: [],
              weaknesses: [],
              preferredFoot: "Right",
              explicitAttributes: { workRate: wr },
            },
            x: presserPos.x,
            y: presserPos.y,
          });
          const wLow = evaluatePass(passer, makeRecv(70), [makePresser(1)], { passType: "pass" })
            .value.successProbability;
          const wHigh = evaluatePass(passer, makeRecv(70), [makePresser(99)], { passType: "pass" })
            .value.successProbability;
          if (Math.abs(wHigh - wLow) > CAP) {
            throw new Error(`workRate cap exceeded: ${Math.abs(wHigh - wLow)}`);
          }
        }
        checked += 1;
      }
      expect(checked).toBe(SOAK_CASES);
    }
  );
});
