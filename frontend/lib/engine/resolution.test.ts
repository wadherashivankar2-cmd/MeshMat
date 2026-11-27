import { describe, expect, it } from "vitest";
import { SAMPLE_NEUTRAL_XI } from "../neutral-squad";
import { getOpponent11 } from "../opponent-shapes";
import {
  applyScenarioPositions,
  evaluatePass,
  evaluateSimulateShot,
  findLaneInterceptor,
  resolvePassAttempt,
  resolveShotAttempt,
  toEngineTeam,
  type PitchPlayer,
} from "./index";

describe("Pass & Shot Resolution, Statistical Proof (D2a2)", () => {
  const userPlayers = SAMPLE_NEUTRAL_XI.map((p) => ({
    ...p,
    x: p.pitchX ?? 50,
    y: p.pitchY ?? 50,
  }));
  const oppRaw = getOpponent11("4_4_2");

  it("statistical proof: 2,000 resolutions match displayed probability within 3 percentage points", () => {
    const N = 2000;

    // 1. Easy short pass (ply_06 DM -> ply_08 CM)
    let shortSuccess = 0;
    let shortDisplayed = 0;
    for (let seed = 1; seed <= N; seed++) {
      const res = resolvePassAttempt({
        userPlayers,
        opponentPlayers: oppRaw,
        fromId: "ply_06",
        toId: "ply_08",
        passType: "pass",
        squadFormation: "4-3-3",
        opponentStrength: "Average",
        selectedManager: "Brian Clough",
        playstyle: "possession",
        passRisk: "balanced",
        tempo: "normal",
        playSeed: seed,
        stepIndex: 0,
      });
      if (seed === 1) shortDisplayed = Math.round(res.value.evaluation.successProbability * 100);
      if (res.value.success) shortSuccess++;
    }
    const shortObserved = (shortSuccess / N) * 100;

    // 2. Through ball (ply_10 AM -> ply_09 ST)
    let throughSuccess = 0;
    let throughDisplayed = 0;
    for (let seed = 1; seed <= N; seed++) {
      const res = resolvePassAttempt({
        userPlayers,
        opponentPlayers: oppRaw,
        fromId: "ply_10",
        toId: "ply_09",
        passType: "throughBall",
        squadFormation: "4-3-3",
        opponentStrength: "Average",
        selectedManager: "Brian Clough",
        playstyle: "possession",
        passRisk: "balanced",
        tempo: "normal",
        playSeed: seed,
        stepIndex: 0,
      });
      if (seed === 1) throughDisplayed = Math.round(res.value.evaluation.successProbability * 100);
      if (res.value.success) throughSuccess++;
    }
    const throughObserved = (throughSuccess / N) * 100;

    // 3. Risky long ball (ply_03 CB -> ply_09 ST, 60m+ across opponent block)
    let longSuccess = 0;
    let longDisplayed = 0;
    for (let seed = 1; seed <= N; seed++) {
      const res = resolvePassAttempt({
        userPlayers,
        opponentPlayers: oppRaw,
        fromId: "ply_03",
        toId: "ply_09",
        passType: "pass",
        squadFormation: "4-3-3",
        opponentStrength: "Elite",
        selectedManager: "Brian Clough",
        playstyle: "possession",
        passRisk: "high",
        tempo: "high",
        playSeed: seed,
        stepIndex: 0,
      });
      if (seed === 1) longDisplayed = Math.round(res.value.evaluation.successProbability * 100);
      if (res.value.success) longSuccess++;
    }
    const longObserved = (longSuccess / N) * 100;

    // 4. Shot from attacking third (ply_09 ST at x=82, y=50)
    let shotGoals = 0;
    let shotDisplayed = 0;
    const shotEval = evaluateSimulateShot({
      userPlayers,
      opponentPlayers: oppRaw,
      ballHolderId: "ply_09",
      squadFormation: "4-3-3",
      opponentStrength: "Average",
      selectedManager: "Brian Clough",
    });
    shotDisplayed = shotEval.value.chancePct;

    for (let seed = 1; seed <= N; seed++) {
      const res = resolveShotAttempt({
        userPlayers,
        opponentPlayers: oppRaw,
        ballHolderId: "ply_09",
        squadFormation: "4-3-3",
        opponentStrength: "Average",
        selectedManager: "Brian Clough",
        playSeed: seed,
        stepIndex: 0,
      });
      if (res.value.outcome === "goal") shotGoals++;
    }
    const shotObserved = (shotGoals / N) * 100;

    console.log(
      `[STAT PROOF] short: displayed=${shortDisplayed}% observed=${shortObserved.toFixed(2)}% | ` +
        `through: displayed=${throughDisplayed}% observed=${throughObserved.toFixed(2)}% | ` +
        `long: displayed=${longDisplayed}% observed=${longObserved.toFixed(2)}% | ` +
        `shot: displayed=${shotDisplayed}% observed=${shotObserved.toFixed(2)}%`
    );

    expect(Math.abs(shortObserved - shortDisplayed)).toBeLessThanOrEqual(3);
    expect(Math.abs(throughObserved - throughDisplayed)).toBeLessThanOrEqual(3);
    expect(Math.abs(longObserved - longDisplayed)).toBeLessThanOrEqual(3);
    expect(Math.abs(shotObserved - shotDisplayed)).toBeLessThanOrEqual(3);
  });

  it("same seed gives the same outcomes and Replay is reproducible", () => {
    const runSequence = (seed: number) => {
      const s0 = resolvePassAttempt({
        userPlayers,
        opponentPlayers: oppRaw,
        fromId: "ply_06",
        toId: "ply_10",
        passType: "throughBall",
        squadFormation: "4-3-3",
        opponentStrength: "Average",
        selectedManager: "Pep Guardiola",
        playstyle: "tiki_taka",
        passRisk: "balanced",
        tempo: "normal",
        playSeed: seed,
        stepIndex: 0,
      });
      const s1 = resolveShotAttempt({
        userPlayers,
        opponentPlayers: oppRaw,
        ballHolderId: "ply_09",
        squadFormation: "4-3-3",
        opponentStrength: "Average",
        selectedManager: "Pep Guardiola",
        playSeed: seed,
        stepIndex: 1,
      });
      return {
        passSuccess: s0.value.success,
        passRoll: s0.value.roll,
        shotOutcome: s1.value.outcome,
        shotRoll: s1.value.roll,
      };
    };

    const first = runSequence(12345);
    const replay = runSequence(12345);
    expect(replay).toEqual(first);
  });

  it("Speedster through ball is unlocked and has higher success than a baseline player", () => {
    const passer: PitchPlayer = {
      player: {
        id: "p1",
        name: "Passer",
        position: "CM",
        canAlsoPlay: [],
        role: "Playmaker",
        strengths: [],
        weaknesses: [],
        preferredFoot: "Right",
      },
      x: 50,
      y: 34,
    };
    const speedster: PitchPlayer = {
      player: {
        id: "p2",
        name: "Speedster",
        position: "ST",
        canAlsoPlay: [],
        role: "Speedster",
        strengths: ["Pace"],
        weaknesses: [],
        preferredFoot: "Right",
      },
      x: 72,
      y: 34,
    };
    const baseline: PitchPlayer = {
      player: {
        id: "p3",
        name: "Baseline",
        position: "ST",
        canAlsoPlay: [],
        role: "None",
        strengths: [],
        weaknesses: [],
        preferredFoot: "Right",
      },
      x: 72,
      y: 34,
    };
    const defender: PitchPlayer = {
      player: {
        id: "d1",
        name: "CB",
        position: "CB",
        canAlsoPlay: [],
        role: "None",
        strengths: [],
        weaknesses: [],
        preferredFoot: "Right",
      },
      x: 75,
      y: 34,
    };

    const resSpeed = evaluatePass(passer, speedster, [defender], { passType: "throughBall" });
    const resBase = evaluatePass(passer, baseline, [defender], { passType: "throughBall" });

    expect(resSpeed.value.unlocked).toBe(true);
    expect(resSpeed.value.successProbability).toBeGreaterThan(resBase.value.successProbability);
  });

  it("Ball Winner receiving under pressure has lower risk than without the role", () => {
    const passer: PitchPlayer = {
      player: {
        id: "p1",
        name: "Passer",
        position: "CM",
        canAlsoPlay: [],
        role: "None",
        strengths: [],
        weaknesses: [],
        preferredFoot: "Right",
      },
      x: 40,
      y: 34,
    };
    const ballWinner: PitchPlayer = {
      player: {
        id: "p2",
        name: "Ball Winner",
        position: "CM",
        canAlsoPlay: [],
        role: "Ball Winner",
        strengths: [],
        weaknesses: [],
        preferredFoot: "Right",
      },
      x: 55,
      y: 34,
    };
    const noRole: PitchPlayer = {
      player: {
        ...ballWinner.player,
        id: "p3",
        role: "None",
      },
      x: 55,
      y: 34,
    };
    const pressingDef: PitchPlayer = {
      player: {
        id: "d1",
        name: "Marker",
        position: "CM",
        canAlsoPlay: [],
        role: "None",
        strengths: [],
        weaknesses: [],
        preferredFoot: "Right",
      },
      x: 56.5,
      y: 34,
    };

    const resBW = evaluatePass(passer, ballWinner, [pressingDef], { passType: "pass" });
    const resNone = evaluatePass(passer, noRole, [pressingDef], { passType: "pass" });

    expect(resBW.value.successProbability).toBeGreaterThan(resNone.value.successProbability);
  });

  it("raising passer passing from 60 to 85 never raises displayed risk", () => {
    const oppTeam = toEngineTeam(oppRaw, { isOpponent: true, opponentStrength: "Average" }).value;
    const recv: PitchPlayer = {
      player: {
        id: "r1",
        name: "Recv",
        position: "CM",
        canAlsoPlay: [],
        role: "None",
        strengths: [],
        weaknesses: [],
        preferredFoot: "Right",
      },
      x: 60,
      y: 34,
    };
    const passer60: PitchPlayer = {
      player: {
        id: "p1",
        name: "Passer",
        position: "CM",
        canAlsoPlay: [],
        role: "None",
        strengths: [],
        weaknesses: [],
        preferredFoot: "Right",
        explicitAttributes: { passing: 60 },
      },
      x: 45,
      y: 34,
    };
    const passer85: PitchPlayer = {
      player: {
        ...passer60.player,
        explicitAttributes: { passing: 85 },
      },
      x: 45,
      y: 34,
    };

    const r60 = evaluatePass(passer60, recv, oppTeam, { passType: "pass" });
    const r85 = evaluatePass(passer85, recv, oppTeam, { passType: "pass" });
    expect(r85.value.successProbability).toBeGreaterThanOrEqual(r60.value.successProbability);
  });

  it("interceptor is always a defender on the lane when defenders are on the lane", () => {
    const passer: PitchPlayer = {
      player: {
        id: "p1",
        name: "Passer",
        position: "DM",
        canAlsoPlay: [],
        role: "None",
        strengths: [],
        weaknesses: [],
        preferredFoot: "Right",
      },
      x: 40,
      y: 34,
    };
    const receiver: PitchPlayer = {
      player: {
        id: "p2",
        name: "Recv",
        position: "ST",
        canAlsoPlay: [],
        role: "None",
        strengths: [],
        weaknesses: [],
        preferredFoot: "Right",
      },
      x: 75,
      y: 34,
    };
    const oppTeam = toEngineTeam(
      [
        { id: "opp_off", name: "OffLane", number: 2, position: "RB", x: 55, y: 10 },
        { id: "opp_lane1", name: "OnLane1", number: 4, position: "CB", x: 58, y: 50 },
        { id: "opp_lane2", name: "OnLane2", number: 6, position: "DM", x: 56, y: 51 },
      ],
      { isOpponent: true, opponentStrength: "Average" }
    ).value;

    const interceptor = findLaneInterceptor(
      passer,
      receiver,
      [
        { pitchPlayer: oppTeam[0], number: 2, xPct: 55, yPct: 10 },
        { pitchPlayer: oppTeam[1], number: 4, xPct: 58, yPct: 50 },
        { pitchPlayer: oppTeam[2], number: 6, xPct: 56, yPct: 51 },
      ],
      "4-3-3"
    );

    expect(interceptor).not.toBeNull();
    expect(interceptor?.onLane).toBe(true);
    expect(["opp_lane1", "opp_lane2"]).toContain(interceptor?.id);
  });

  it("free-kick direct shot and throw-in resolve via resolveEvent within 3 pp of displayed probability", () => {
    const N = 2000;
    const fkPos = applyScenarioPositions(userPlayers, oppRaw, "ply_10", "free_kick");
    const fkEval = evaluateSimulateShot({
      userPlayers: fkPos.userPlayers,
      opponentPlayers: fkPos.opponentPlayers,
      ballHolderId: "ply_10",
      squadFormation: "4-3-3",
      opponentStrength: "Average",
      selectedManager: "Brian Clough",
      isFreeKick: true,
    }).value;
    expect(fkEval.evaluation.unlocked).toBe(true);

    let fkGoals = 0;
    for (let seed = 1; seed <= N; seed++) {
      const res = resolveShotAttempt({
        userPlayers: fkPos.userPlayers,
        opponentPlayers: fkPos.opponentPlayers,
        ballHolderId: "ply_10",
        squadFormation: "4-3-3",
        opponentStrength: "Average",
        selectedManager: "Brian Clough",
        isFreeKick: true,
        playSeed: seed,
        stepIndex: 0,
      });
      if (res.value.outcome === "goal") fkGoals++;
    }
    const fkObserved = (fkGoals / N) * 100;
    console.log(
      `[STAT PROOF FK SHOT] displayed=${fkEval.chancePct}% observed=${fkObserved.toFixed(2)}%`
    );
    expect(Math.abs(fkObserved - fkEval.chancePct)).toBeLessThanOrEqual(3);

    // Throw-in resolution reproducibility
    const throwPos = applyScenarioPositions(userPlayers, oppRaw, "ply_06", "throw_in");
    const t1 = resolvePassAttempt({
      userPlayers: throwPos.userPlayers,
      opponentPlayers: throwPos.opponentPlayers,
      fromId: "ply_06",
      toId: "ply_10",
      passType: "pass",
      squadFormation: "4-3-3",
      opponentStrength: "Average",
      selectedManager: "Brian Clough",
      playstyle: "possession",
      passRisk: "balanced",
      tempo: "normal",
      playSeed: 77,
      stepIndex: 0,
    });
    const t2 = resolvePassAttempt({
      userPlayers: throwPos.userPlayers,
      opponentPlayers: throwPos.opponentPlayers,
      fromId: "ply_06",
      toId: "ply_10",
      passType: "pass",
      squadFormation: "4-3-3",
      opponentStrength: "Average",
      selectedManager: "Brian Clough",
      playstyle: "possession",
      passRisk: "balanced",
      tempo: "normal",
      playSeed: 77,
      stepIndex: 0,
    });
    expect(t1.value.success).toBe(t2.value.success);
    expect(t1.value.roll).toBe(t2.value.roll);
  });
});
