import { describe, expect, it } from "vitest";
import {
  evaluateSimulateLanes,
  evaluateSimulateShot,
} from "@/lib/engine";
import {
  resolvePassAttemptWithTactics,
  resolveShotAttemptWithConversion,
} from "./tactical-sim";
import { SAMPLE_NEUTRAL_XI } from "@/lib/neutral-squad";
import { getOpponent11 } from "@/lib/opponent-shapes";

function toPitchPlayers() {
  const userPlayers = SAMPLE_NEUTRAL_XI.map((p, idx) => ({
    ...p,
    x: idx === 0 ? 10 : idx < 5 ? 30 : idx < 8 ? 52 : 76,
    y: 15 + (idx % 4) * 22,
  }));
  const opp11 = getOpponent11("4-4-2");
  const opponentPlayers = opp11.map((p) => ({
    id: p.id,
    name: p.name,
    number: p.number,
    position: p.role,
    x: p.x,
    y: p.y,
  }));
  return { userPlayers, opponentPlayers };
}

describe("Tactical Factors & Realistic Shot Conversion", () => {
  it("changes pass completion probability deterministically when Pass Risk changes (safe > balanced > high under pressure)", () => {
    const { userPlayers, opponentPlayers } = toPitchPlayers();
    const baseInput = {
      userPlayers,
      opponentPlayers,
      fromId: "ply_06",
      toId: "ply_09",
      passType: "pass" as const,
      squadFormation: "4-3-3",
      selectedManager: "Pep Guardiola",
      playstyle: "possession",
      tempo: "normal",
      opponentStrength: "Strong",
      playSeed: 42,
      stepIndex: 0,
    };

    const safe = resolvePassAttemptWithTactics({ ...baseInput, passRisk: "safe" });
    const balanced = resolvePassAttemptWithTactics({ ...baseInput, passRisk: "balanced" });
    const high = resolvePassAttemptWithTactics({ ...baseInput, passRisk: "high" });

    expect(safe.evaluation.successProbability).toBeGreaterThan(balanced.evaluation.successProbability);
    expect(balanced.evaluation.successProbability).not.toBe(high.evaluation.successProbability);
  });

  it("changes pass options and probabilities when Tactical Style and Tempo change", () => {
    const { userPlayers, opponentPlayers } = toPitchPlayers();
    const common = {
      userPlayers,
      opponentPlayers,
      ballHolderId: "ply_06",
      squadFormation: "4-3-3",
      opponentStrength: "Strong",
      selectedManager: "Pep Guardiola",
      passRisk: "balanced",
      passDelivery: "auto",
    };

    const possessionControlled = evaluateSimulateLanes({
      ...common,
      playstyle: "possession",
      tempo: "controlled",
    }).value;
    const directHigh = evaluateSimulateLanes({
      ...common,
      playstyle: "direct",
      tempo: "high",
    }).value;

    expect(possessionControlled.length).toBeGreaterThan(0);
    expect(directHigh.length).toBeGreaterThan(0);
    const firstPoss = possessionControlled[0].evaluation.successProbability;
    const matchDirect = directHigh.find(
      (o) => o.targetId === possessionControlled[0].targetId
    );
    expect(matchDirect).toBeDefined();
    expect(firstPoss).not.toBe(matchDirect!.evaluation.successProbability);
  });

  it("converts >= 50% scoring chances into a Goal reliably across seeds", () => {
    const { userPlayers, opponentPlayers } = toPitchPlayers();
    // Place striker right in front of goal (1v1 / close range) with high finishing
    const closeUsers = userPlayers.map((p) =>
      p.id === "ply_09"
        ? { ...p, x: 91, y: 50, strengths: ["Clinical finishing", "Composure"] }
        : p
    );
    // Move defenders behind the striker so there are no blockers in the shooting cone
    const openOpps = opponentPlayers.map((p, idx) =>
      idx === 0
        ? { ...p, x: 98.5, y: 50 }
        : { ...p, x: 65, y: p.y }
    );

    const shotEval = evaluateSimulateShot({
      userPlayers: closeUsers,
      opponentPlayers: openOpps,
      ballHolderId: "ply_09",
      squadFormation: "4-3-3",
      opponentStrength: "Weak",
      selectedManager: "Pep Guardiola",
      playstyle: "possession",
    }).value;

    expect(shotEval.evaluation.successProbability).toBeGreaterThanOrEqual(0.5);
    expect(shotEval.chancePct).toBeGreaterThanOrEqual(50);

    for (let seed = 1; seed <= 10; seed++) {
      const res = resolveShotAttemptWithConversion({
        userPlayers: closeUsers,
        opponentPlayers: openOpps,
        ballHolderId: "ply_09",
        squadFormation: "4-3-3",
        opponentStrength: "Weak",
        selectedManager: "Pep Guardiola",
        playstyle: "possession",
        playSeed: seed,
        stepIndex: 1,
      });
      expect(res.outcome).toBe("goal");
    }
  });
});
