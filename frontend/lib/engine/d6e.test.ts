import { describe, expect, it } from "vitest";
import { en } from "../locales/en";
import { SAMPLE_NEUTRAL_XI } from "../neutral-squad";
import { getOpponent11 } from "../opponent-shapes";
import { normalizePlayer, readV2Store, V2_STORE_KEY } from "../v2-store";
import {
  ATTRIBUTE_KEYS,
  OPTIONAL_ATTRIBUTE_KEYS,
  OPTIONAL_POSITION_BASELINES,
  POSITION_CODES,
  createSeededRng,
  deriveAttributes,
  effectiveAttributes,
  evaluatePass,
  evaluateShot,
  evaluateSimulateLanes,
  evaluateSimulateShot,
  getOptionalPositionBaseline,
  getPositionBaseline,
  relevantAttributesForZone,
  type EnginePlayer,
  type PitchPlayer,
} from "./index";

function makePlayer(overrides: Partial<EnginePlayer> = {}): EnginePlayer {
  return {
    id: "p_test",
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

describe("D6e Shot Context & Niche Attributes", () => {
  it("(1a) aerial (aerialDuels) 30 vs 90 moves crosses, corners, header shots, and long balls by (0.3, 3) pp and 0 at baseline", () => {
    const gk: PitchPlayer = { player: makePlayer({ id: "gk", position: "GK" }), x: 103.5, y: 34 };
    const winger: PitchPlayer = { player: makePlayer({ id: "rw", position: "RW" }), x: 92, y: 60 };
    const stBaseVal = getPositionBaseline("ST").attributes.aerial;
    const makeSt = (aerial?: number): PitchPlayer => ({
      player: makePlayer({
        id: "st",
        position: "ST",
        ...(aerial !== undefined ? { explicitAttributes: { aerial } } : {}),
      }),
      x: 94,
      y: 34,
    });
    const cb: PitchPlayer = { player: makePlayer({ id: "cb", position: "CB" }), x: 93, y: 40 };

    // Cross
    const crossMiss = evaluatePass(winger, makeSt(undefined), [cb], { passType: "cross" }).value.successProbability;
    const crossBase = evaluatePass(winger, makeSt(stBaseVal), [cb], { passType: "cross" }).value.successProbability;
    const crossLow = evaluatePass(winger, makeSt(30), [cb], { passType: "cross" }).value.successProbability;
    const crossHigh = evaluatePass(winger, makeSt(90), [cb], { passType: "cross" }).value.successProbability;
    const crossDiffPp = (crossHigh - crossLow) * 100;
    expect(crossBase).toBe(crossMiss);
    expect(crossDiffPp).toBeGreaterThan(0.3);
    expect(crossDiffPp).toBeLessThan(3);

    // Corner delivery
    const cornerLow = evaluatePass(winger, makeSt(30), [cb], { passType: "cross", isCorner: true }).value.successProbability;
    const cornerHigh = evaluatePass(winger, makeSt(90), [cb], { passType: "cross", isCorner: true }).value.successProbability;
    const cornerDiffPp = (cornerHigh - cornerLow) * 100;
    expect(cornerDiffPp).toBeGreaterThan(0.3);
    expect(cornerDiffPp).toBeLessThan(3);

    // Header / corner shot
    const headMiss = evaluateShot(makeSt(undefined), gk, [], { bodyPart: "head", isCorner: true }).value.successProbability;
    const headBase = evaluateShot(makeSt(stBaseVal), gk, [], { bodyPart: "head", isCorner: true }).value.successProbability;
    const headLow = evaluateShot(makeSt(30), gk, [], { bodyPart: "head", isCorner: true }).value.successProbability;
    const headHigh = evaluateShot(makeSt(90), gk, [], { bodyPart: "head", isCorner: true }).value.successProbability;
    const headDiffPp = (headHigh - headLow) * 100;
    expect(headBase).toBe(headMiss);
    expect(headDiffPp).toBeGreaterThan(0.3);
    expect(headDiffPp).toBeLessThan(3);

    // Long ball receiving
    const cm: PitchPlayer = { player: makePlayer({ id: "cm", position: "CM" }), x: 45, y: 34 };
    const rwBase = getPositionBaseline("RW").attributes.aerial;
    const makeRw = (aerial?: number): PitchPlayer => ({
      player: makePlayer({
        id: "rw_l",
        position: "RW",
        ...(aerial !== undefined ? { explicitAttributes: { aerial } } : {}),
      }),
      x: 82,
      y: 52,
    });
    const lbMiss = evaluatePass(cm, makeRw(undefined), [], { passType: "longBall" }).value.successProbability;
    const lbBase = evaluatePass(cm, makeRw(rwBase), [], { passType: "longBall" }).value.successProbability;
    const lbLow = evaluatePass(cm, makeRw(30), [], { passType: "longBall" }).value.successProbability;
    const lbHigh = evaluatePass(cm, makeRw(90), [], { passType: "longBall" }).value.successProbability;
    const lbDiffPp = (lbHigh - lbLow) * 100;
    expect(lbBase).toBe(lbMiss);
    expect(lbDiffPp).toBeGreaterThan(0.3);
    expect(lbDiffPp).toBeLessThan(3);
  });

  it("(1b) workRate 30 vs 90 moves pressing term and out-of-possession cover by (0.3, 3) pp and 0 at baseline", () => {
    const passer: PitchPlayer = { player: makePlayer({ id: "p", position: "CM" }), x: 50, y: 34 };
    const recv: PitchPlayer = { player: makePlayer({ id: "r", position: "AM" }), x: 74, y: 34 };
    const defBaseWr = getPositionBaseline("CM").attributes.workRate;
    const makePresser = (workRate?: number): PitchPlayer => ({
      player: makePlayer({
        id: "d",
        position: "CM",
        ...(workRate !== undefined ? { explicitAttributes: { workRate } } : {}),
      }),
      x: 51.4,
      y: 34,
    });

    // Pressing term (stronger presser workRate lowers passer completion)
    const pressMiss = evaluatePass(passer, recv, [makePresser(undefined)], { passType: "pass" }).value.successProbability;
    const pressBase = evaluatePass(passer, recv, [makePresser(defBaseWr)], { passType: "pass" }).value.successProbability;
    const pressLow = evaluatePass(passer, recv, [makePresser(30)], { passType: "pass" }).value.successProbability;
    const pressHigh = evaluatePass(passer, recv, [makePresser(90)], { passType: "pass" }).value.successProbability;
    const pressDiffPp = (pressLow - pressHigh) * 100;
    expect(pressBase).toBe(pressMiss);
    expect(pressDiffPp).toBeGreaterThan(0.3);
    expect(pressDiffPp).toBeLessThan(3);

    // Out-of-possession cover
    const dynCtx = {
      ball: { x: 50, y: 34 },
      phase: "out_of_possession" as const,
      ownLineHeight: 0.4,
      oppLineHeight: 0.4,
    };
    const coverDef = (workRate?: number): PitchPlayer => ({
      player: makePlayer({
        id: "d2",
        position: "CM",
        ...(workRate !== undefined ? { explicitAttributes: { workRate } } : {}),
      }),
      x: 62,
      y: 44,
    });
    const oopMiss = evaluatePass(passer, recv, [coverDef(undefined)], { passType: "pass", dynamicZone: dynCtx }).value.successProbability;
    const oopBase = evaluatePass(passer, recv, [coverDef(defBaseWr)], { passType: "pass", dynamicZone: dynCtx }).value.successProbability;
    const oopLow = evaluatePass(passer, recv, [coverDef(30)], { passType: "pass", dynamicZone: dynCtx }).value.successProbability;
    const oopHigh = evaluatePass(passer, recv, [coverDef(90)], { passType: "pass", dynamicZone: dynCtx }).value.successProbability;
    const oopDiffPp = (oopLow - oopHigh) * 100;
    expect(oopBase).toBe(oopMiss);
    expect(oopDiffPp).toBeGreaterThan(0.3);
    expect(oopDiffPp).toBeLessThan(3);
  });

  it("(1c) offBallMovement 30 vs 90 moves passes, through balls, and shot opportunity (cone) by (0.3, 3) pp and 0 at baseline", () => {
    const passer: PitchPlayer = { player: makePlayer({ id: "am", position: "AM" }), x: 58, y: 34 };
    const stBaseOff = getOptionalPositionBaseline("ST").offBallMovement;
    const makeSt = (offBallMovement?: number): PitchPlayer => ({
      player: makePlayer({
        id: "st",
        position: "ST",
        ...(offBallMovement !== undefined ? { explicitAttributes: { offBallMovement } } : {}),
      }),
      x: 80,
      y: 34,
    });

    // Pass receiver skill
    const passMiss = evaluatePass(passer, makeSt(undefined), [], { passType: "pass" }).value.successProbability;
    const passBase = evaluatePass(passer, makeSt(stBaseOff), [], { passType: "pass" }).value.successProbability;
    const passLow = evaluatePass(passer, makeSt(30), [], { passType: "pass" }).value.successProbability;
    const passHigh = evaluatePass(passer, makeSt(90), [], { passType: "pass" }).value.successProbability;
    const passDiffPp = (passHigh - passLow) * 100;
    expect(passBase).toBe(passMiss);
    expect(passDiffPp).toBeGreaterThan(0.3);
    expect(passDiffPp).toBeLessThan(3);

    // Through-ball receiver skill
    const cbOnside: PitchPlayer = { player: makePlayer({ id: "cb", position: "CB" }), x: 83, y: 42 };
    const tbMiss = evaluatePass(passer, makeSt(undefined), [cbOnside], { passType: "throughBall" }).value.successProbability;
    const tbBase = evaluatePass(passer, makeSt(stBaseOff), [cbOnside], { passType: "throughBall" }).value.successProbability;
    const tbLow = evaluatePass(passer, makeSt(30), [cbOnside], { passType: "throughBall" }).value.successProbability;
    const tbHigh = evaluatePass(passer, makeSt(90), [cbOnside], { passType: "throughBall" }).value.successProbability;
    const tbDiffPp = (tbHigh - tbLow) * 100;
    expect(tbBase).toBe(tbMiss);
    expect(tbDiffPp).toBeGreaterThan(0.3);
    expect(tbDiffPp).toBeLessThan(3);

    // Shot opportunity with defender in cone
    const gk: PitchPlayer = { player: makePlayer({ id: "gk", position: "GK" }), x: 103.5, y: 34 };
    const shooter = (offBallMovement?: number): PitchPlayer => ({
      player: makePlayer({
        id: "st_s",
        position: "ST",
        ...(offBallMovement !== undefined ? { explicitAttributes: { offBallMovement } } : {}),
      }),
      x: 91,
      y: 34,
    });
    const coneCb: PitchPlayer = { player: makePlayer({ id: "cb_c", position: "CB" }), x: 96, y: 34 };
    const shotMiss = evaluateShot(shooter(undefined), gk, [coneCb]).value.successProbability;
    const shotBase = evaluateShot(shooter(stBaseOff), gk, [coneCb]).value.successProbability;
    const shotLow = evaluateShot(shooter(30), gk, [coneCb]).value.successProbability;
    const shotHigh = evaluateShot(shooter(90), gk, [coneCb]).value.successProbability;
    const shotDiffPp = (shotHigh - shotLow) * 100;
    expect(shotBase).toBe(shotMiss);
    expect(shotDiffPp).toBeGreaterThan(0.3);
    expect(shotDiffPp).toBeLessThan(3);

    // Baselines in [40, 80], FWD/AM high, role/strength/weakness derivation, zone-fit relevance
    for (const pos of POSITION_CODES) {
      const val = OPTIONAL_POSITION_BASELINES[pos].offBallMovement;
      expect(val).toBeGreaterThanOrEqual(40);
      expect(val).toBeLessThanOrEqual(80);
    }
    expect(OPTIONAL_POSITION_BASELINES.ST.offBallMovement).toBeGreaterThan(OPTIONAL_POSITION_BASELINES.CB.offBallMovement);
    expect(OPTIONAL_POSITION_BASELINES.AM.offBallMovement).toBeGreaterThan(OPTIONAL_POSITION_BASELINES.GK.offBallMovement);

    const poacher = deriveAttributes(makePlayer({ position: "ST", role: "Poacher", strengths: ["Near-Post Movement"] }));
    const plainSt = deriveAttributes(makePlayer({ position: "ST" }));
    const weakSt = deriveAttributes(makePlayer({ position: "ST", weaknesses: ["Discipline"] }));
    expect(poacher.value.attributes.offBallMovement!).toBeGreaterThan(plainSt.value.attributes.offBallMovement!);
    expect(weakSt.value.attributes.offBallMovement!).toBeLessThan(plainSt.value.attributes.offBallMovement!);

    expect(relevantAttributesForZone({ col: 5, row: 2, id: "opp_box:center", label: "", xMinM: 87.5, xMaxM: 105, yMinM: 27.2, yMaxM: 40.8 })).toContain("offBallMovement");
    expect(relevantAttributesForZone({ col: 2, row: 0, id: "mid_def:left_wing", label: "", xMinM: 35, xMaxM: 52.5, yMinM: 0, yMaxM: 13.6 })).toContain("workRate");
  });

  it("(2) missing offBallMovement equals baseline and leaves old teams & ATTRIBUTE_KEYS unchanged", () => {
    expect(ATTRIBUTE_KEYS.length).toBe(25);
    expect(OPTIONAL_ATTRIBUTE_KEYS).toEqual(["offBallMovement"]);

    const oldP = makePlayer({ id: "old", position: "AM", role: "Playmaker", strengths: ["Vision"] });
    const derivedOld = deriveAttributes(oldP).value.attributes;
    const explicitBaseline = deriveAttributes({
      ...oldP,
      explicitAttributes: { offBallMovement: derivedOld.offBallMovement },
    }).value.attributes;
    expect(explicitBaseline).toEqual(derivedOld);
    expect(effectiveAttributes(oldP, { col: 4, row: 2 }).value.attributes).toEqual(
      effectiveAttributes(
        { ...oldP, explicitAttributes: { offBallMovement: derivedOld.offBallMovement } },
        { col: 4, row: 2 }
      ).value.attributes
    );
  });

  it("(3) shot context offset is zero when formation/playstyle are absent or neutral", () => {
    const gk: PitchPlayer = { player: makePlayer({ id: "gk", position: "GK" }), x: 103.5, y: 34 };
    const st: PitchPlayer = { player: makePlayer({ id: "st", position: "ST" }), x: 90, y: 34 };
    const cb: PitchPlayer = { player: makePlayer({ id: "cb", position: "CB" }), x: 96, y: 34 };

    const none = evaluateShot(st, gk, [cb]).value;
    const empty = evaluateShot(st, gk, [cb], {}).value;
    const neutral = evaluateShot(st, gk, [cb], {
      formation: "4-4-2",
      playstyle: "balanced_direct",
    }).value;

    expect(empty.successProbability).toBe(none.successProbability);
    expect(neutral.successProbability).toBe(none.successProbability);
    expect(neutral.reasons.some((r) => r.key === "engine.reason.shotContext")).toBe(false);
  });

  it("(4) attacking playstyle in 3-5-2 gives higher shot probability than defensive 4-3-3 by < 3 pp and emits top-3 reason", () => {
    const gk: PitchPlayer = { player: makePlayer({ id: "gk", position: "GK" }), x: 103.5, y: 34 };
    const st: PitchPlayer = { player: makePlayer({ id: "st", position: "ST" }), x: 89, y: 34 };
    const cb: PitchPlayer = { player: makePlayer({ id: "cb", position: "CB" }), x: 95, y: 34 };

    const att = evaluateShot(st, gk, [cb], {
      formation: "3-5-2",
      playstyle: "gegenpressing",
    }).value;
    const def = evaluateShot(st, gk, [cb], {
      formation: "4-3-3",
      playstyle: "low_block",
    }).value;

    const diffPp = (att.successProbability - def.successProbability) * 100;
    expect(diffPp).toBeGreaterThan(0);
    expect(diffPp).toBeLessThan(3);

    const attReason = att.reasons.slice(0, 3).find((r) => r.key === "engine.reason.shotContext");
    const defReason = def.reasons.slice(0, 3).find((r) => r.key === "engine.reason.shotContext");
    expect(attReason).toBeDefined();
    expect(defReason).toBeDefined();
    expect(attReason!.signedImpact).toBeGreaterThan(0);
    expect(defReason!.signedImpact).toBeLessThan(0);
    expect(en["engine.reason.shotContext"]).toBeDefined();

    // Also via evaluateSimulateShot with playstyle passed through
    const userPlayers = SAMPLE_NEUTRAL_XI.map((p) => ({ ...p, x: p.pitchX ?? 50, y: p.pitchY ?? 50 }));
    const opp = getOpponent11("4_4_2");
    const simAtt = evaluateSimulateShot({
      userPlayers,
      opponentPlayers: opp,
      ballHolderId: "ply_09",
      squadFormation: "3-5-2",
      opponentStrength: "Strong",
      selectedManager: "Ralf Rangnick",
      playstyle: "gegenpressing",
    }).value;
    const simDef = evaluateSimulateShot({
      userPlayers,
      opponentPlayers: opp,
      ballHolderId: "ply_09",
      squadFormation: "4-3-3",
      opponentStrength: "Strong",
      selectedManager: "José Mourinho",
      playstyle: "low_block",
    }).value;
    const simDiffPp = (simAtt.evaluation.successProbability - simDef.evaluation.successProbability) * 100;
    expect(simDiffPp).toBeGreaterThan(0);
    expect(simDiffPp).toBeLessThan(3);
  });

  it("(5) attribute and shot-context caps hold (< 3 pp) over seeded random inputs", () => {
    const rng = createSeededRng(20261129);
    const formations = ["4-3-3", "4-4-2", "4-2-3-1", "3-5-2", "5-4-1", "4-1-2-3"];
    const styles = ["tiki_taka", "gegenpressing", "possession", "counter_attack", "low_block", "balanced_direct"];
    const gk: PitchPlayer = { player: makePlayer({ id: "gk", position: "GK" }), x: 103.5, y: 34 };

    for (let i = 0; i < 200; i++) {
      const pPos = POSITION_CODES[Math.floor(rng() * POSITION_CODES.length)];
      const rPos = POSITION_CODES[Math.floor(rng() * POSITION_CODES.length)];
      const passer: PitchPlayer = {
        player: makePlayer({ id: `p_${i}`, position: pPos }),
        x: 20 + rng() * 65,
        y: 8 + rng() * 52,
      };
      const recvPos = { x: Math.min(100, passer.x + 8 + rng() * 35), y: 8 + rng() * 52 };
      const presser: PitchPlayer = {
        player: makePlayer({ id: `d_${i}`, position: "DM", explicitAttributes: { workRate: 30 } }),
        x: passer.x + rng() * 3,
        y: passer.y + (rng() - 0.5) * 3,
      };
      const presserHigh: PitchPlayer = {
        ...presser,
        player: { ...presser.player, explicitAttributes: { workRate: 90 } },
      };

      const pLowWr = evaluatePass(passer, { player: makePlayer({ id: "r", position: rPos }), ...recvPos }, [presser], { passType: "pass" }).value.successProbability;
      const pHighWr = evaluatePass(passer, { player: makePlayer({ id: "r", position: rPos }), ...recvPos }, [presserHigh], { passType: "pass" }).value.successProbability;
      expect(Math.abs(pLowWr - pHighWr) * 100).toBeLessThan(3);

      const passType = (["pass", "throughBall", "longBall", "cross"] as const)[Math.floor(rng() * 4)];
      const rLow = evaluatePass(
        passer,
        { player: makePlayer({ id: "rl", position: rPos, explicitAttributes: { aerial: 30, offBallMovement: 30 } }), ...recvPos },
        [presser],
        { passType }
      ).value.successProbability;
      const rHigh = evaluatePass(
        passer,
        { player: makePlayer({ id: "rh", position: rPos, explicitAttributes: { aerial: 90, offBallMovement: 90 } }), ...recvPos },
        [presser],
        { passType }
      ).value.successProbability;
      expect(Math.abs(rHigh - rLow) * 100).toBeLessThan(3);

      const shooter: PitchPlayer = {
        player: makePlayer({ id: `s_${i}`, position: "ST" }),
        x: 75 + rng() * 24,
        y: 14 + rng() * 40,
      };
      const coneDef: PitchPlayer = {
        player: makePlayer({ id: `cd_${i}`, position: "CB" }),
        x: (shooter.x + 105) / 2,
        y: (shooter.y + 34) / 2,
      };
      const baseShot = evaluateShot(shooter, gk, [coneDef]).value.successProbability;
      const f = formations[Math.floor(rng() * formations.length)];
      const s = styles[Math.floor(rng() * styles.length)];
      const ctxShot = evaluateShot(shooter, gk, [coneDef], { formation: f, playstyle: s }).value.successProbability;
      expect(Math.abs(ctxShot - baseShot) * 100).toBeLessThan(3);

      const sLow = evaluateShot(
        { ...shooter, player: makePlayer({ id: "sl", position: "ST", explicitAttributes: { offBallMovement: 30 } }) },
        gk,
        [coneDef]
      ).value.successProbability;
      const sHigh = evaluateShot(
        { ...shooter, player: makePlayer({ id: "sh", position: "ST", explicitAttributes: { offBallMovement: 90 } }) },
        gk,
        [coneDef]
      ).value.successProbability;
      expect(Math.abs(sHigh - sLow) * 100).toBeLessThan(3);
    }
  });

  it("(6) determinism: identical inputs produce identical outputs", () => {
    const userPlayers = SAMPLE_NEUTRAL_XI.map((p) => ({ ...p, x: p.pitchX ?? 50, y: p.pitchY ?? 50 }));
    const opp = getOpponent11("4_4_2");

    const s1 = evaluateSimulateShot({
      userPlayers,
      opponentPlayers: opp,
      ballHolderId: "ply_09",
      squadFormation: "3-5-2",
      opponentStrength: "Strong",
      selectedManager: "Pep Guardiola",
      playstyle: "tiki_taka",
    }).value;
    const s2 = evaluateSimulateShot({
      userPlayers,
      opponentPlayers: opp,
      ballHolderId: "ply_09",
      squadFormation: "3-5-2",
      opponentStrength: "Strong",
      selectedManager: "Pep Guardiola",
      playstyle: "tiki_taka",
    }).value;
    expect(s1).toEqual(s2);
  });

  it("(7) stored v2 team without new attribute fields loads and simulates cleanly", () => {
    const legacyPlayers = SAMPLE_NEUTRAL_XI.map((p) => {
      const { ...rest } = p;
      return normalizePlayer(
        {
          id: rest.id,
          name: rest.name,
          number: rest.number,
          position: rest.position,
          x: rest.pitchX ?? 50,
          y: rest.pitchY ?? 50,
          role: rest.significantFactor,
          strengths: rest.strengths,
          weaknesses: rest.weaknesses,
          preferredFoot: rest.preferredFoot,
          canAlsoPlay: rest.canAlsoPlay,
        },
        0
      );
    });

    const payload = {
      version: 2,
      activeTeamId: "team_legacy",
      squad: {
        formationId: "4-3-3",
        formationName: "4-3-3 Attack",
        players: legacyPlayers,
      },
      simulate: {
        playstyle: "possession",
        opponentShape: "4_4_2",
        selectedManager: "Pep Guardiola",
      },
    };

    const storageMap = new Map<string, string>([[V2_STORE_KEY, JSON.stringify(payload)]]);
    const prevWindow = (globalThis as Record<string, unknown>).window;
    const prevLocalStorage = (globalThis as Record<string, unknown>).localStorage;
    Object.defineProperty(globalThis, "window", { value: globalThis, configurable: true });
    Object.defineProperty(globalThis, "localStorage", {
      value: {
        getItem: (k: string) => storageMap.get(k) ?? null,
        setItem: (k: string, v: string) => {
          storageMap.set(k, v);
        },
      },
      configurable: true,
    });

    try {
      const store = readV2Store();
      expect(store.squad?.players.length).toBe(11);
      const loadedPlayers = store.squad!.players;
      const opp = getOpponent11("4_4_2");

      const lanes = evaluateSimulateLanes({
        userPlayers: loadedPlayers,
        opponentPlayers: opp,
        ballHolderId: "ply_06",
        squadFormation: store.squad!.formationId,
        opponentStrength: "Strong",
        selectedManager: store.simulate!.selectedManager!,
        playstyle: store.simulate!.playstyle!,
        passRisk: "balanced",
        tempo: "normal",
        passDelivery: "auto",
      });
      expect(lanes.warnings).toEqual([]);
      expect(lanes.value.length).toBeGreaterThan(0);

      const shot = evaluateSimulateShot({
        userPlayers: loadedPlayers,
        opponentPlayers: opp,
        ballHolderId: "ply_09",
        squadFormation: store.squad!.formationId,
        opponentStrength: "Strong",
        selectedManager: store.simulate!.selectedManager!,
        playstyle: store.simulate!.playstyle!,
      });
      expect(shot.warnings).toEqual([]);
      expect(shot.value.evaluation.successProbability).toBeGreaterThan(0);
    } finally {
      Object.defineProperty(globalThis, "window", { value: prevWindow, configurable: true });
      Object.defineProperty(globalThis, "localStorage", { value: prevLocalStorage, configurable: true });
    }
  });
});
