import { describe, expect, it } from "vitest";
import {
  ENGINE_CONFIG,
  TEAM_LANE_PLAYSTYLE_SPREAD_CONFIG,
  evaluateAllLanes,
  evaluatePass,
  evaluateSimulateLanes,
  resolvePassAttempt,
  toEngineTeam,
} from "./index";
import { SAMPLE_NEUTRAL_XI } from "../neutral-squad";
import { getOpponent11 } from "../opponent-shapes";

function makeSeededUserPlayers() {
  return SAMPLE_NEUTRAL_XI.map((p) => ({
    ...p,
    x: p.pitchX ?? 50,
    y: p.pitchY ?? 50,
  }));
}

describe("D8d Wider Team-Driven Lane Options across Formations", () => {
  it("(1) no formation/playstyle setup gives exact baseline behaviour (zero effect)", () => {
    const userPlayers = makeSeededUserPlayers();
    const oppRaw = getOpponent11("4_4_2");
    const users = toEngineTeam(userPlayers).value;
    const opps = toEngineTeam(oppRaw, {
      isOpponent: true,
      opponentStrength: "Strong",
    }).value;
    const holder = users.find((u) => u.player.id === "ply_06")!;
    const mates = users.filter((u) => u.player.id !== "ply_06");

    for (const passType of ["pass", "throughBall", "longBall", "cross"] as const) {
      const lanes = evaluateAllLanes(holder, mates, opps, { passType }).value;
      for (const item of lanes) {
        const mate = mates.find((m) => m.player.id === item.targetId)!;
        const single = evaluatePass(holder, mate, opps, { passType }).value;
        expect(item.evaluation).toEqual(single);
      }
    }
    const tbUnlocked = evaluateAllLanes(holder, mates, opps, { passType: "throughBall" })
      .value.filter((l) => l.evaluation.unlocked)
      .map((l) => l.targetId);
    expect(tbUnlocked).toEqual(["ply_05", "ply_02", "ply_11", "ply_07"]);
  });

  it("(2) attacking >= defensive lane count for all 6 formations, strictly more for >= 4 of 6, visible lanes stay 3..5", () => {
    const userPlayers = makeSeededUserPlayers();
    const oppRaw = getOpponent11("4_4_2");
    const formations = Object.keys(ENGINE_CONFIG.formations);
    expect(formations).toHaveLength(6);

    let strictlyMoreCount = 0;
    for (const formation of formations) {
      const att = evaluateSimulateLanes({
        userPlayers,
        opponentPlayers: oppRaw,
        ballHolderId: "ply_06",
        squadFormation: formation,
        opponentStrength: "Strong",
        selectedManager: "Ralf Rangnick",
        playstyle: "gegenpressing",
        passRisk: "balanced",
        tempo: "normal",
        passDelivery: "auto",
      }).value;
      const def = evaluateSimulateLanes({
        userPlayers,
        opponentPlayers: oppRaw,
        ballHolderId: "ply_06",
        squadFormation: formation,
        opponentStrength: "Strong",
        selectedManager: "José Mourinho",
        playstyle: "low_block",
        passRisk: "balanced",
        tempo: "normal",
        passDelivery: "auto",
      }).value;

      expect(att.length).toBeGreaterThanOrEqual(3);
      expect(att.length).toBeLessThanOrEqual(5);
      expect(def.length).toBeGreaterThanOrEqual(3);
      expect(def.length).toBeLessThanOrEqual(5);
      expect(att.length).toBeGreaterThanOrEqual(def.length);
      if (att.length > def.length) {
        strictlyMoreCount += 1;
      }
    }

    expect(strictlyMoreCount).toBeGreaterThanOrEqual(4);
  });

  it("(3) single-pass probability change <= 1 pp (0 pp from gate offsets) and bounded spread constants", () => {
    const userPlayers = makeSeededUserPlayers();
    const oppRaw = getOpponent11("4_4_2");
    const users = toEngineTeam(userPlayers).value;
    const opps = toEngineTeam(oppRaw, {
      isOpponent: true,
      opponentStrength: "Strong",
    }).value;
    const holder = users.find((u) => u.player.id === "ply_06")!;
    const mates = users.filter((u) => u.player.id !== "ply_06");

    // 4-4-2 + possession matches neutral baseline probability within 1 pp (exact 0 pp)
    for (const mate of mates) {
      for (const passType of ["pass", "throughBall", "longBall", "cross"] as const) {
        const base = evaluatePass(holder, mate, opps, { passType }).value;
        const withNeutral = evaluatePass(holder, mate, opps, {
          passType,
          formation: "4-4-2",
          playstyle: "possession",
        }).value;
        expect(
          Math.abs(withNeutral.successProbability - base.successProbability) * 100
        ).toBeLessThanOrEqual(1);
      }
    }

    expect(TEAM_LANE_PLAYSTYLE_SPREAD_CONFIG.styleGateProbShift).toBeLessThanOrEqual(0.05);
    expect(TEAM_LANE_PLAYSTYLE_SPREAD_CONFIG.styleGateSkillShift).toBeLessThanOrEqual(2);
  });

  it("(4) determinism across all 4 newly responsive formations", () => {
    const userPlayers = makeSeededUserPlayers();
    const oppRaw = getOpponent11("4_3_3");
    for (const formation of ["4-4-2", "4-2-3-1", "4-1-2-3", "4-3-3"]) {
      const params = {
        userPlayers,
        opponentPlayers: oppRaw,
        ballHolderId: "ply_06",
        squadFormation: formation,
        opponentStrength: "Strong",
        selectedManager: "Ralf Rangnick",
        playstyle: "gegenpressing",
        passRisk: "balanced",
        tempo: "normal",
        passDelivery: "auto",
      };
      const a = evaluateSimulateLanes(params).value;
      const b = evaluateSimulateLanes(params).value;
      expect(a).toEqual(b);

      const r1 = resolvePassAttempt({
        ...params,
        fromId: "ply_06",
        toId: a[0].targetId,
        passType: a[0].passType === "throughBall" ? "throughBall" : "pass",
        playSeed: 16,
        stepIndex: 0,
      }).value;
      const r2 = resolvePassAttempt({
        ...params,
        fromId: "ply_06",
        toId: b[0].targetId,
        passType: b[0].passType === "throughBall" ? "throughBall" : "pass",
        playSeed: 16,
        stepIndex: 0,
      }).value;
      expect(r1).toEqual(r2);
    }
  });
});
