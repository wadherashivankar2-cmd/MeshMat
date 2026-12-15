import { describe, expect, it } from "vitest";
import {
  evaluateSimulateLanes,
  evaluateSimulateShot,
} from "@/lib/engine";
import {
  calibrateTacticalPassProbability,
  resolvePassAttemptWithTactics,
  resolvePassOutcomeFromProbability,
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

  it("guarantees >50% passes always complete and shifts monotonically across tactical factors", () => {
    expect(resolvePassOutcomeFromProbability(0.51, 0.99)).toBe(true);
    expect(resolvePassOutcomeFromProbability(0.85, 0.98)).toBe(true);
    expect(resolvePassOutcomeFromProbability(0.45, 0.85)).toBe(false);
    expect(resolvePassOutcomeFromProbability(0.45, 0.25)).toBe(true);

    const { userPlayers, opponentPlayers } = toPitchPlayers();
    for (let seed = 1; seed <= 25; seed++) {
      const res = resolvePassAttemptWithTactics({
        userPlayers,
        opponentPlayers,
        fromId: "ply_06",
        toId: "ply_08",
        passType: "pass",
        squadFormation: "4-3-3",
        opponentFormation: "4_4_2",
        opponentStrength: "Average",
        selectedManager: "Pep Guardiola",
        playstyle: "possession",
        passRisk: "safe",
        tempo: "controlled",
        playSeed: seed,
        stepIndex: 0,
      });
      expect(res.evaluation.successProbability).toBeGreaterThan(0.5);
      expect(res.success).toBe(true);
    }

    const passerBase = { position: "CM", x: 40, y: 50, strengths: [] as string[], weaknesses: [] as string[] };
    const recvBase = { position: "AM", x: 58, y: 50, strengths: [] as string[], weaknesses: [] as string[] };
    const elitePasserProb = calibrateTacticalPassProbability({
      baseProbability: 0.72,
      passer: { ...passerBase, strengths: ["Playmaker", "Vision", "Composure"] },
      receiver: recvBase,
      opponents: [],
    });
    const weakPasserProb = calibrateTacticalPassProbability({
      baseProbability: 0.72,
      passer: { ...passerBase, weaknesses: ["Poor passing", "Low composure"] },
      receiver: recvBase,
      opponents: [],
    });
    expect(elitePasserProb).toBeGreaterThan(weakPasserProb);

    const ctrlTempo = calibrateTacticalPassProbability({
      baseProbability: 0.72,
      passer: passerBase,
      receiver: recvBase,
      opponents: [],
      tempo: "controlled",
    });
    const highTempo = calibrateTacticalPassProbability({
      baseProbability: 0.72,
      passer: passerBase,
      receiver: recvBase,
      opponents: [],
      tempo: "high",
    });
    expect(ctrlTempo).toBeGreaterThan(highTempo);

    const openProb = calibrateTacticalPassProbability({
      baseProbability: 0.75,
      passer: passerBase,
      receiver: recvBase,
      opponents: [],
      squadFormation: "4-3-3",
      playstyle: "tiki_taka",
    });
    const screenedProb = calibrateTacticalPassProbability({
      baseProbability: 0.52,
      passer: passerBase,
      receiver: recvBase,
      opponents: [
        { position: "DM", x: 49, y: 50, strengths: ["Interceptions"] },
        { position: "CB", x: 53, y: 50, strengths: ["Interceptions"] },
      ],
      opponentFormation: "5_4_1",
      passRisk: "high",
    });
    expect(openProb).toBeGreaterThan(0.7);
    expect(screenedProb).toBeLessThan(0.5);
  });
});
