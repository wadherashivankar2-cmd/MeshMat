import { describe, expect, it } from "vitest";
import {
  ENGINE_CONFIG,
  evaluateAllLanes,
  evaluatePass,
  evaluateSimulateLanes,
  type EnginePlayer,
  type PitchPlayer,
} from "./index";

function player(id: string, position: string, role = "None"): EnginePlayer {
  return {
    id,
    name: id,
    position,
    canAlsoPlay: [],
    role,
    strengths: [],
    weaknesses: [],
    preferredFoot: "Right",
    explicitAttributes: {
      passing: 82,
      vision: 82,
      longPassing: 80,
      pace: 84,
      acceleration: 84,
      firstTouch: 80,
      positioning: 80,
      composure: 80,
    },
  };
}

describe("Offside rule (second-last opponent including GK)", () => {
  const halfX = ENGINE_CONFIG.pitch.lengthM / 2; // 52.5m
  const gk: PitchPlayer = { player: player("opp_gk", "GK"), x: 97, y: 34 };
  const cb1: PitchPlayer = { player: player("opp_cb1", "CB"), x: 75, y: 28 };
  const cb2: PitchPlayer = { player: player("opp_cb2", "CB"), x: 72, y: 40 };
  const cmOpp: PitchPlayer = { player: player("opp_cm", "CM"), x: 58, y: 34 };
  const defenders: PitchPlayer[] = [gk, cb1, cb2, cmOpp];

  it("(1) attacker behind all outfield defenders and in front of the GK is offside", () => {
    const passer: PitchPlayer = { player: player("am", "AM", "Playmaker"), x: 60, y: 34 };
    const runner: PitchPlayer = { player: player("st", "ST", "Speedster"), x: 82, y: 34 };

    const res = evaluatePass(passer, runner, defenders, { passType: "throughBall" }).value;
    expect(res.offside).toBe(true);
    expect(res.unlocked).toBe(false);
  });

  it("(2) attacker level with the second-last opponent is onside", () => {
    const passer: PitchPlayer = { player: player("am", "AM", "Playmaker"), x: 60, y: 34 };
    const levelRunner: PitchPlayer = { player: player("st", "ST", "Speedster"), x: 75, y: 34 };

    const res = evaluatePass(passer, levelRunner, defenders, { passType: "throughBall" }).value;
    expect(res.offside).toBe(false);
  });

  it("(3) attacker behind the ball (even ahead of second-last opponent) is onside", () => {
    const passer: PitchPlayer = { player: player("am", "AM", "Playmaker"), x: 84, y: 30 };
    const behindBallRunner: PitchPlayer = { player: player("st", "ST", "Speedster"), x: 80, y: 38 };

    const res = evaluatePass(passer, behindBallRunner, defenders, { passType: "throughBall" }).value;
    expect(res.offside).toBe(false);
  });

  it("(4) attacker in own half (even ahead of second-last opponent) is onside", () => {
    const highLineOpps: PitchPlayer[] = [
      { player: player("opp_gk", "GK"), x: 85, y: 34 },
      { player: player("opp_cb1", "CB"), x: 46, y: 28 },
      { player: player("opp_cb2", "CB"), x: 44, y: 40 },
    ];
    const passer: PitchPlayer = { player: player("cm", "CM", "Playmaker"), x: 35, y: 34 };
    const ownHalfRunner: PitchPlayer = { player: player("st", "ST", "Speedster"), x: halfX - 1, y: 34 };

    const res = evaluatePass(passer, ownHalfRunner, highLineOpps, { passType: "throughBall" }).value;
    expect(res.offside).toBe(false);
  });

  it("(5) throughBall lane to an offside runner is locked and flagged offside in lane evaluation", () => {
    const passer: PitchPlayer = { player: player("am", "AM", "Playmaker"), x: 60, y: 34 };
    const offsideSt: PitchPlayer = { player: player("st", "ST", "Speedster"), x: 82, y: 34 };
    const onsideLw: PitchPlayer = { player: player("lw", "LW", "Speedster"), x: 73, y: 18 };

    const lanes = evaluateAllLanes(passer, [offsideSt, onsideLw], defenders, {
      passType: "throughBall",
    }).value;
    const stLane = lanes.find((l) => l.targetId === "st")!;
    const lwLane = lanes.find((l) => l.targetId === "lw")!;

    expect(stLane.evaluation.offside).toBe(true);
    expect(stLane.evaluation.unlocked).toBe(false);
    expect(stLane.evaluation.reasons.some((r) => r.key === "engine.reason.offsideRisk")).toBe(true);
    expect(lwLane.evaluation.offside).toBe(false);

    // evaluateSimulateLanes never surfaces a locked offside throughBall lane
    const userPlayers = [
      { id: "gk", name: "GK", number: 1, position: "GK", x: 10, y: 50 },
      { id: "am", name: "AM", number: 10, position: "AM", x: 57, y: 50, role: "Playmaker" },
      { id: "st", name: "ST", number: 9, position: "ST", x: 82, y: 50, role: "Speedster" },
      { id: "lw", name: "LW", number: 11, position: "LW", x: 68, y: 20, role: "Speedster" },
    ];
    const oppPlayers = [
      { id: "opp_gk", name: "GK", number: 1, position: "GK", x: 92, y: 50 },
      { id: "opp_cb1", name: "CB1", number: 4, position: "CB", x: 72, y: 40 },
      { id: "opp_cb2", name: "CB2", number: 5, position: "CB", x: 70, y: 60 },
    ];
    const simLanes = evaluateSimulateLanes({
      userPlayers,
      opponentPlayers: oppPlayers,
      ballHolderId: "am",
      squadFormation: "4-3-3",
      opponentStrength: "Average",
      selectedManager: "Brian Clough",
      playstyle: "counter_attack",
      passRisk: "balanced",
      tempo: "normal",
      passDelivery: "through",
    }).value;

    expect(simLanes.some((l) => l.targetId === "st")).toBe(false);
    expect(simLanes.some((l) => l.targetId === "lw" && l.passType === "throughBall")).toBe(true);
  });
});
