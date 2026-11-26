import { describe, expect, it } from "vitest";
import { SAMPLE_NEUTRAL_XI } from "../neutral-squad";
import { getOpponent11 } from "../opponent-shapes";
import {
  OPPONENT_STRENGTHS,
  buildOpponentEnginePlayer,
  evaluateAllLanes,
  evaluatePass,
  evaluateSimulateLanes,
  fromPitchMetres,
  mapManagerToPlaystyle,
  mapOpponentShapeToFormation,
  mapOpponentStrength,
  mapPassDelivery,
  mapPassRisk,
  mapSquadFormation,
  mapTacticalStyleToPlaystyle,
  mapTempo,
  toEnginePlayer,
  toEngineTeam,
  toPitchMetres,
} from "./index";

describe("Engine Adapter & Option Mapping (D2a1)", () => {
  it("coordinate round-trip stays within 0.01 m", () => {
    const samples = [
      { x: 0, y: 0 },
      { x: 100, y: 100 },
      { x: 50, y: 50 },
      { x: 10, y: 18 },
      { x: 84.37, y: 61.92 },
      { x: 27.5, y: 73.1 },
    ];
    for (const s of samples) {
      const m1 = toPitchMetres(s.x, s.y);
      const pct = fromPitchMetres(m1.x, m1.y);
      const m2 = toPitchMetres(pct.x, pct.y);
      expect(Math.abs(m2.x - m1.x)).toBeLessThan(0.01);
      expect(Math.abs(m2.y - m1.y)).toBeLessThan(0.01);
    }
  });

  it("maps every UI dropdown option without warnings", () => {
    const managers = ["Brian Clough", "Pep Guardiola", "José Mourinho", "Ralf Rangnick"];
    for (const m of managers) {
      const res = mapManagerToPlaystyle(m);
      expect(res.warnings).toEqual([]);
    }

    const styles = ["tiki_taka", "gegenpressing", "possession", "counter_attack", "low_block"];
    for (const s of styles) {
      const res = mapTacticalStyleToPlaystyle(s);
      expect(res.warnings).toEqual([]);
    }

    for (const r of ["safe", "balanced", "high"]) {
      const res = mapPassRisk(r);
      expect(res.warnings).toEqual([]);
    }

    for (const t of ["controlled", "normal", "high"]) {
      const res = mapTempo(t);
      expect(res.warnings).toEqual([]);
    }

    for (const shape of ["5_4_1", "4_4_2", "4_3_3", "3_5_2"]) {
      const res = mapOpponentShapeToFormation(shape);
      expect(res.warnings).toEqual([]);
    }

    for (const form of ["4-3-3", "4-4-2", "4-2-3-1", "3-5-2", "5-4-1", "4-1-2-3"]) {
      const res = mapSquadFormation(form);
      expect(res.warnings).toEqual([]);
    }

    for (const del of ["auto", "feet", "through"]) {
      const res = mapPassDelivery(del);
      expect(res.warnings).toEqual([]);
    }

    for (const str of OPPONENT_STRENGTHS) {
      const res = mapOpponentStrength(str);
      expect(res.warnings).toEqual([]);
    }
  });

  it("toEnginePlayer and toEngineTeam never throw on malformed input and return warnings", () => {
    const badPlayer = toEnginePlayer(null);
    expect(badPlayer.value.position).toBe("CM");
    expect(badPlayer.warnings.length).toBeGreaterThan(0);

    const badTeam = toEngineTeam("not-an-array");
    expect(badTeam.value).toEqual([]);
    expect(badTeam.warnings.length).toBeGreaterThan(0);

    const oppGk = buildOpponentEnginePlayer({ id: "opp_gk", number: 1, position: "GK" }, "Average");
    expect(oppGk.value.explicitAttributes?.reflexes).toBeGreaterThan(
      oppGk.value.explicitAttributes?.finishing ?? 0
    );
  });

  it("opponent strength is monotonic: stronger opponents never raise our pass success", () => {
    const userPlayers = SAMPLE_NEUTRAL_XI.map((p) => ({
      ...p,
      x: p.pitchX ?? 50,
      y: p.pitchY ?? 50,
    }));
    const oppRaw = getOpponent11("4_4_2");

    const userTeam = toEngineTeam(userPlayers, { isOpponent: false }).value;
    const holder = userTeam.find((p) => p.player.id === "ply_06")!;
    const teammates = userTeam.filter((p) => p.player.id !== holder.player.id);

    const probsByStrength = OPPONENT_STRENGTHS.map((strength) => {
      const oppTeam = toEngineTeam(oppRaw, {
        isOpponent: true,
        opponentStrength: strength,
      }).value;
      const lanes = evaluateAllLanes(holder, teammates, oppTeam, {
        formation: "4-3-3",
        playstyle: "possession",
      }).value;
      return new Map(lanes.map((l) => [l.targetId, l.evaluation.successProbability]));
    });

    for (let i = 0; i < OPPONENT_STRENGTHS.length - 1; i++) {
      const weaker = probsByStrength[i];
      const stronger = probsByStrength[i + 1];
      for (const [id, pWeak] of Array.from(weaker.entries())) {
        const pStrong = stronger.get(id)!;
        expect(pStrong).toBeLessThanOrEqual(pWeak + 1e-9);
      }
    }
  });

  it("blends secondaryPlaystyle and applies riskAppetite/tempo overrides in PassContext", () => {
    const userPlayers = SAMPLE_NEUTRAL_XI.map((p) => ({
      ...p,
      x: p.pitchX ?? 50,
      y: p.pitchY ?? 50,
    }));
    const oppRaw = getOpponent11("4_4_2");
    const userTeam = toEngineTeam(userPlayers).value;
    const oppTeam = toEngineTeam(oppRaw, { isOpponent: true, opponentStrength: "Average" }).value;
    const holder = userTeam.find((p) => p.player.id === "ply_06")!;
    const target = userTeam.find((p) => p.player.id === "ply_08")!;

    const safeRes = evaluatePass(holder, target, oppTeam, {
      formation: "4-3-3",
      playstyle: "tiki_taka",
      secondaryPlaystyle: "possession",
      secondaryPlaystyleWeight: 0.3,
      riskAppetite: 0.25,
      tempo: 0.3,
    });
    const highRiskRes = evaluatePass(holder, target, oppTeam, {
      formation: "4-3-3",
      playstyle: "tiki_taka",
      secondaryPlaystyle: "counter_attack",
      secondaryPlaystyleWeight: 0.3,
      riskAppetite: 0.8,
      tempo: 0.85,
    });

    expect(safeRes.value.successProbability).toBeGreaterThan(
      highRiskRes.value.successProbability
    );

    const simLanes = evaluateSimulateLanes({
      userPlayers,
      opponentPlayers: oppRaw,
      ballHolderId: "ply_06",
      squadFormation: "4-3-3",
      opponentStrength: "Average",
      selectedManager: "Brian Clough",
      playstyle: "possession",
      passRisk: "balanced",
      tempo: "normal",
      passDelivery: "auto",
    });
    expect(simLanes.value.length).toBeLessThanOrEqual(4);
    expect(simLanes.value.every((l) => l.evaluation.unlocked)).toBe(true);
    const receiverIds = simLanes.value.map((l) => l.targetId);
    expect(new Set(receiverIds).size).toBe(receiverIds.length);
  });
});
