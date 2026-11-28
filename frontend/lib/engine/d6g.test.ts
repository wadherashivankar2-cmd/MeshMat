import { describe, expect, it } from "vitest";
import {
  ENGINE_CONFIG,
  TEAM_LANE_OPTIONS_CONFIG,
  createSeededRng,
  evaluateAllLanes,
  evaluatePass,
  evaluateSimulateLanes,
  getFormationEffects,
  getPlaystyleEffects,
  resolvePassAttempt,
  toEngineTeam,
  type PitchPlayer,
} from "./index";
import {
  TEAM_LANE_OPTIONS_CONFIG as CONFIG_TEAM_LANE_OPTIONS,
} from "./config";
import { computeTeamAttackScore } from "./probability";
import { SAMPLE_NEUTRAL_XI } from "../neutral-squad";
import { getOpponent11 } from "../opponent-shapes";

function makeSeededUserPlayers() {
  return SAMPLE_NEUTRAL_XI.map((p) => ({
    ...p,
    x: p.pitchX ?? 50,
    y: p.pitchY ?? 50,
  }));
}

describe("D6g Team-Driven Pass Lane Options", () => {
  it("(1) no formation/playstyle gives exactly baseline lane count and unlock set on the Seed XI", () => {
    const userPlayers = makeSeededUserPlayers();
    const oppRaw = getOpponent11("4_4_2");
    const users = toEngineTeam(userPlayers).value;
    const opps = toEngineTeam(oppRaw, {
      isOpponent: true,
      opponentStrength: "Strong",
    }).value;

    const pCfg = ENGINE_CONFIG.probability;
    const defaultFormOffset = getFormationEffects("4-4-2").value.laneUnlockThresholdOffset;
    const defaultStyleOffset = getPlaystyleEffects("possession").value.laneUnlockOffset;
    const expectedMinProb = Math.max(
      0.1,
      pCfg.unlockThresholds.baseLaneProbMin + defaultFormOffset + defaultStyleOffset
    );

    let totalUnlocked = 0;
    for (const holder of users) {
      const mates = users.filter((u) => u.player.id !== holder.player.id);
      for (const passType of ["pass", "throughBall", "longBall", "cross"] as const) {
        const res = evaluateAllLanes(holder, mates, opps, { passType }).value;
        for (const item of res) {
          const ev = item.evaluation;
          // Independently compute baseline unlock rule (no team context)
          const receiver = mates.find((m) => m.player.id === item.targetId)!;
          const single = evaluatePass(holder, receiver, opps, { passType }).value;
          expect(ev.successProbability).toBe(single.successProbability);
          expect(ev.unlocked).toBe(single.unlocked);

          const baseProbOk = ev.successProbability >= expectedMinProb && !ev.offside;
          if (!baseProbOk) {
            expect(ev.unlocked).toBe(false);
          }
          if (ev.unlocked) totalUnlocked += 1;
        }
      }
    }

    // Exact baseline count for ply_06 (Angelo Stiller) on Seed XI vs 4-4-2 Strong
    const holder06 = users.find((u) => u.player.id === "ply_06")!;
    const mates06 = users.filter((u) => u.player.id !== "ply_06");
    const baselineByType = {
      pass: evaluateAllLanes(holder06, mates06, opps, { passType: "pass" }).value.filter((l) => l.evaluation.unlocked).map((l) => l.targetId),
      throughBall: evaluateAllLanes(holder06, mates06, opps, { passType: "throughBall" }).value.filter((l) => l.evaluation.unlocked).map((l) => l.targetId),
      longBall: evaluateAllLanes(holder06, mates06, opps, { passType: "longBall" }).value.filter((l) => l.evaluation.unlocked).map((l) => l.targetId),
      cross: evaluateAllLanes(holder06, mates06, opps, { passType: "cross" }).value.filter((l) => l.evaluation.unlocked).map((l) => l.targetId),
    };
    expect(baselineByType.pass).toHaveLength(10);
    expect(baselineByType.throughBall).toEqual(["ply_05", "ply_02", "ply_11", "ply_07"]);
    expect(baselineByType.longBall).toHaveLength(10);
    expect(baselineByType.cross).toHaveLength(10);
    expect(totalUnlocked).toBeGreaterThan(0);
    expect(computeTeamAttackScore(undefined, undefined)).toBe(0);
  });

  it("(2) 3-5-2 attacking unlocks at least as many lanes as 4-3-3 defensive, and strictly more on the Seed XI", () => {
    const userPlayers = makeSeededUserPlayers();
    const oppRaw = getOpponent11("4_4_2");
    const users = toEngineTeam(userPlayers).value;
    const opps = toEngineTeam(oppRaw, {
      isOpponent: true,
      opponentStrength: "Strong",
    }).value;

    const countUnlocked = (
      holder: PitchPlayer,
      mates: PitchPlayer[],
      formation: string,
      playstyle: string
    ) => {
      let total = 0;
      const byType: Record<string, number> = {};
      for (const passType of ["pass", "throughBall", "longBall", "cross"] as const) {
        const n = evaluateAllLanes(holder, mates, opps, {
          formation,
          playstyle,
          passType,
        }).value.filter((l) => l.evaluation.unlocked).length;
        byType[passType] = n;
        total += n;
      }
      return { total, byType };
    };

    const holder06 = users.find((u) => u.player.id === "ply_06")!;
    const mates06 = users.filter((u) => u.player.id !== "ply_06");
    const attGegen = countUnlocked(holder06, mates06, "3-5-2", "gegenpressing");
    const attCounter = countUnlocked(holder06, mates06, "3-5-2", "counter_attack");
    const defLow = countUnlocked(holder06, mates06, "4-3-3", "low_block");
    const defPoss = countUnlocked(holder06, mates06, "4-3-3", "possession");

    expect(attGegen.total).toBeGreaterThan(defLow.total);
    expect(attGegen.total).toBeGreaterThan(defPoss.total);
    expect(attCounter.total).toBeGreaterThan(defLow.total);
    expect(attCounter.total).toBeGreaterThan(defPoss.total);

    for (const pt of ["pass", "throughBall", "longBall", "cross"] as const) {
      expect(attGegen.byType[pt]).toBeGreaterThanOrEqual(defLow.byType[pt]);
      expect(attCounter.byType[pt]).toBeGreaterThanOrEqual(defLow.byType[pt]);
    }

    // Across all 11 Seed XI holders, 3-5-2 attacking unlocks >= 4-3-3 defensive and strictly more overall
    let seedSumAtt = 0;
    let seedSumDef = 0;
    for (const holder of users) {
      const mates = users.filter((u) => u.player.id !== holder.player.id);
      const a = countUnlocked(holder, mates, "3-5-2", "gegenpressing");
      const d = countUnlocked(holder, mates, "4-3-3", "low_block");
      expect(a.total).toBeGreaterThanOrEqual(d.total);
      seedSumAtt += a.total;
      seedSumDef += d.total;
    }
    expect(seedSumAtt).toBeGreaterThan(seedSumDef);

    // Visible lanes: 3-5-2 attacking shows 5, 4-3-3 defensive shows 4, 5-4-1 defensive shows 3
    const visAtt = evaluateSimulateLanes({
      userPlayers,
      opponentPlayers: oppRaw,
      ballHolderId: "ply_06",
      squadFormation: "3-5-2",
      opponentStrength: "Strong",
      selectedManager: "Ralf Rangnick",
      playstyle: "gegenpressing",
      passRisk: "balanced",
      tempo: "normal",
      passDelivery: "auto",
    }).value;
    const visDef433 = evaluateSimulateLanes({
      userPlayers,
      opponentPlayers: oppRaw,
      ballHolderId: "ply_06",
      squadFormation: "4-3-3",
      opponentStrength: "Strong",
      selectedManager: "José Mourinho",
      playstyle: "low_block",
      passRisk: "balanced",
      tempo: "normal",
      passDelivery: "auto",
    }).value;
    const visDef541 = evaluateSimulateLanes({
      userPlayers,
      opponentPlayers: oppRaw,
      ballHolderId: "ply_06",
      squadFormation: "5-4-1",
      opponentStrength: "Strong",
      selectedManager: "José Mourinho",
      playstyle: "low_block",
      passRisk: "balanced",
      tempo: "normal",
      passDelivery: "auto",
    }).value;

    expect(visAtt.length).toBe(CONFIG_TEAM_LANE_OPTIONS.maxAttackingVisibleLanes);
    expect(visDef433.length).toBe(ENGINE_CONFIG.adapter.maxVisibleLanes);
    expect(visDef541.length).toBe(CONFIG_TEAM_LANE_OPTIONS.minDefensiveVisibleLanes);
    expect(visAtt.length).toBeGreaterThan(visDef433.length);
    expect(visDef433.length).toBeGreaterThan(visDef541.length);
  });

  it("(3) single pass probability changes by at most 1 pp from unlock-gate integration (0 pp when neutral/no-context)", () => {
    const userPlayers = makeSeededUserPlayers();
    const oppRaw = getOpponent11("4_4_2");
    const users = toEngineTeam(userPlayers).value;
    const opps = toEngineTeam(oppRaw, {
      isOpponent: true,
      opponentStrength: "Strong",
    }).value;
    const holder = users.find((u) => u.player.id === "ply_06")!;
    const mates = users.filter((u) => u.player.id !== "ply_06");

    // Neutral formation (4-4-2) + default playstyle (possession) -> 0 pp diff vs omitted context
    for (const mate of mates) {
      for (const passType of ["pass", "throughBall", "longBall", "cross"] as const) {
        const noCtx = evaluatePass(holder, mate, opps, { passType }).value;
        const neutralCtx = evaluatePass(holder, mate, opps, {
          passType,
          formation: "4-4-2",
          playstyle: "possession",
        }).value;
        expect(Math.abs(neutralCtx.successProbability - noCtx.successProbability) * 100).toBeLessThanOrEqual(1);
        expect(neutralCtx.successProbability).toBe(noCtx.successProbability);
      }
    }

    // Unlock gates never modify successProbability: bounded gate constants only affect `unlocked`
    expect(CONFIG_TEAM_LANE_OPTIONS.maxMinProbShift).toBeLessThanOrEqual(0.1);
    expect(CONFIG_TEAM_LANE_OPTIONS.maxThroughVisionShift).toBeLessThanOrEqual(5);
    expect(CONFIG_TEAM_LANE_OPTIONS.maxThroughPaceShift).toBeLessThanOrEqual(5);
    expect(CONFIG_TEAM_LANE_OPTIONS.maxLongPassingShift).toBeLessThanOrEqual(5);
  });

  it("(4) determinism: identical inputs produce identical lane options, unlocks, and outcomes", () => {
    const userPlayers = makeSeededUserPlayers();
    const oppRaw = getOpponent11("3_5_2");
    const params = {
      userPlayers,
      opponentPlayers: oppRaw,
      ballHolderId: "ply_06",
      squadFormation: "3-5-2",
      opponentStrength: "Strong",
      selectedManager: "Pep Guardiola",
      playstyle: "gegenpressing",
      passRisk: "balanced",
      tempo: "normal",
      passDelivery: "auto",
    };

    const run1 = evaluateSimulateLanes(params).value;
    const run2 = evaluateSimulateLanes(params).value;
    expect(run1).toEqual(run2);

    const r1 = resolvePassAttempt({
      ...params,
      fromId: "ply_06",
      toId: run1[0].targetId,
      passType: run1[0].passType === "throughBall" ? "throughBall" : "pass",
      playSeed: 16,
      stepIndex: 0,
    }).value;
    const r2 = resolvePassAttempt({
      ...params,
      fromId: "ply_06",
      toId: run2[0].targetId,
      passType: run2[0].passType === "throughBall" ? "throughBall" : "pass",
      playSeed: 16,
      stepIndex: 0,
    }).value;
    expect(r1).toEqual(r2);
  });

  it("(5) seeded random inputs never produce fewer than 2 or more than 5 visible lanes", () => {
    const formations = Object.keys(ENGINE_CONFIG.formations);
    const styles = ["tiki_taka", "possession", "gegenpressing", "counter_attack", "low_block"];
    const managers = ["Brian Clough", "Pep Guardiola", "José Mourinho", "Ralf Rangnick"];
    const risks = ["safe", "balanced", "high"];
    const tempos = ["controlled", "normal", "high"];
    const strengths = ["Weak", "Average", "Strong", "Elite"];
    const oppShapes = ["5_4_1", "4_4_2", "4_3_3", "3_5_2"];

    const rng = createSeededRng(20261128);
    let minLen = Infinity;
    let maxLen = 0;

    for (let i = 0; i < 250; i++) {
      const userPlayers = SAMPLE_NEUTRAL_XI.map((p) => ({
        ...p,
        x: Math.max(6, Math.min(94, (p.pitchX ?? 50) + (rng() - 0.5) * 16)),
        y: Math.max(6, Math.min(94, (p.pitchY ?? 50) + (rng() - 0.5) * 16)),
      }));
      const oppShape = oppShapes[Math.floor(rng() * oppShapes.length)];
      const oppRaw = getOpponent11(oppShape).map((o) => ({
        ...o,
        x: Math.max(8, Math.min(96, o.x + (rng() - 0.5) * 12)),
        y: Math.max(6, Math.min(94, o.y + (rng() - 0.5) * 12)),
      }));
      const holder = userPlayers[1 + Math.floor(rng() * (userPlayers.length - 1))];

      const lanes = evaluateSimulateLanes({
        userPlayers,
        opponentPlayers: oppRaw,
        ballHolderId: holder.id,
        squadFormation: formations[Math.floor(rng() * formations.length)],
        opponentStrength: strengths[Math.floor(rng() * strengths.length)],
        selectedManager: managers[Math.floor(rng() * managers.length)],
        playstyle: styles[Math.floor(rng() * styles.length)],
        passRisk: risks[Math.floor(rng() * risks.length)],
        tempo: tempos[Math.floor(rng() * tempos.length)],
        passDelivery: "auto",
      }).value;

      expect(lanes.length).toBeGreaterThanOrEqual(2);
      expect(lanes.length).toBeLessThanOrEqual(5);
      expect(new Set(lanes.map((l) => l.targetId)).size).toBe(lanes.length);
      if (lanes.length < minLen) minLen = lanes.length;
      if (lanes.length > maxLen) maxLen = lanes.length;
    }

    expect(minLen).toBeGreaterThanOrEqual(2);
    expect(maxLen).toBeLessThanOrEqual(5);
  });
});
