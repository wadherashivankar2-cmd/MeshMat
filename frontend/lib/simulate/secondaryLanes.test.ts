import { describe, expect, it, vi } from "vitest";
import { SAMPLE_NEUTRAL_XI } from "@/lib/neutral-squad";
import { getOpponent11 } from "@/lib/opponent-shapes";
import { DEFAULT_FORMATION_ID, FORMATIONS } from "@/lib/formations";
import { evaluateSimulateLanes, type PassEvaluation } from "@/lib/engine";
import { evaluateAllTeammatePassOptions, type ResolvedPassOption } from "./passMode";
import {
  computeSecondaryLanesFromContext,
  formatPossessionLostBody,
  selectSecondaryLanes,
} from "./secondaryLanes";

const form = FORMATIONS[DEFAULT_FORMATION_ID] ?? Object.values(FORMATIONS)[0];
const userPlayers = SAMPLE_NEUTRAL_XI.map((p, idx) => {
  const slot = form?.slots?.[idx];
  return {
    id: p.id,
    name: p.name,
    number: p.number,
    position: p.position,
    x: slot?.x ?? p.pitchX ?? 50,
    y: slot?.y ?? p.pitchY ?? 50,
    role: p.position,
    significantFactor: p.significantFactor,
    strengths: p.strengths,
    weaknesses: p.weaknesses,
    canAlsoPlay: p.canAlsoPlay,
    preferredFoot: p.preferredFoot,
    leadershipRole: p.leadershipRole,
  };
});

const slotAnchors = Object.fromEntries(
  SAMPLE_NEUTRAL_XI.map((p, idx) => {
    const slot = form?.slots?.[idx];
    return [p.id, { x: slot?.x ?? p.pitchX ?? 50, y: slot?.y ?? p.pitchY ?? 50, position: p.position }];
  })
);

const opponentPlayers = getOpponent11("4_3_3");

function makeEval(unlocked: boolean, prob: number): PassEvaluation {
  return {
    successProbability: prob,
    interceptionProbability: Number((1 - prob).toFixed(4)),
    riskTier: "Fair",
    unlocked,
    reasons: [],
    distanceM: 15,
    laneWidthM: 6,
    defendersInLane: 0,
    offside: false,
  };
}

describe("D29 secondaryLanes selection & honest loss message", () => {
  it("excludes primary and locked teammates, orders nearest-first then odds, caps 3 desktop / 2 mobile, and all-options returns all unlocked", () => {
    const players = [
      { id: "holder", name: "Holder", x: 20, y: 50 },
      { id: "primary_1", name: "Primary", x: 25, y: 50 },
      { id: "locked_1", name: "Locked", x: 22, y: 50 },
      { id: "near_low", name: "NearLow", x: 30, y: 50 }, // dist 10, 75%
      { id: "near_high", name: "NearHigh", x: 20, y: 60 }, // dist 10, 90%
      { id: "mid_1", name: "Mid1", x: 40, y: 50 }, // dist 20, 88%
      { id: "far_1", name: "Far1", x: 50, y: 50 }, // dist 30, 95%
      { id: "far_2", name: "Far2", x: 60, y: 50 }, // dist 40, 80%
    ];
    const opts = new Map<string, ResolvedPassOption>([
      ["primary_1", { targetId: "primary_1", passMode: "pass", evaluation: makeEval(true, 0.92), chancePct: 92 }],
      ["locked_1", { targetId: "locked_1", passMode: "pass", evaluation: makeEval(false, 0.4), chancePct: 40 }],
      ["near_low", { targetId: "near_low", passMode: "pass", evaluation: makeEval(true, 0.75), chancePct: 75 }],
      ["near_high", { targetId: "near_high", passMode: "pass", evaluation: makeEval(true, 0.9), chancePct: 90 }],
      ["mid_1", { targetId: "mid_1", passMode: "through_ball", evaluation: makeEval(true, 0.88), chancePct: 88 }],
      ["far_1", { targetId: "far_1", passMode: "pass", evaluation: makeEval(true, 0.95), chancePct: 95 }],
      ["far_2", { targetId: "far_2", passMode: "pass", evaluation: makeEval(true, 0.8), chancePct: 80 }],
    ]);

    const desktop = selectSecondaryLanes({
      userPlayers: players,
      fromId: "holder",
      primaryTargetIds: new Set(["primary_1"]),
      isMobile: false,
      showAll: false,
      getOption: (id) => opts.get(id),
    });
    expect(desktop.map((d) => d.targetId)).toEqual(["near_high", "near_low", "mid_1"]);

    const mobile = selectSecondaryLanes({
      userPlayers: players,
      fromId: "holder",
      primaryTargetIds: new Set(["primary_1"]),
      isMobile: true,
      showAll: false,
      getOption: (id) => opts.get(id),
    });
    expect(mobile.map((d) => d.targetId)).toEqual(["near_high", "near_low"]);

    const all = selectSecondaryLanes({
      userPlayers: players,
      fromId: "holder",
      primaryTargetIds: new Set(["primary_1"]),
      isMobile: true,
      showAll: true,
      getOption: (id) => opts.get(id),
    });
    expect(all.map((d) => d.targetId)).toEqual(["near_high", "near_low", "mid_1", "far_1", "far_2"]);
  });

  it("for EVERY ball carrier of neutral XI and EVERY passDelivery x passRisk, every unlocked teammate is reachable and odds match evaluateAllTeammatePassOptions", () => {
    const deliveries = ["auto", "feet", "through"] as const;
    const risks = ["safe", "balanced", "high"] as const;

    for (const carrier of userPlayers) {
      for (const passDelivery of deliveries) {
        for (const passRisk of risks) {
          const primary = evaluateSimulateLanes({
            userPlayers,
            opponentPlayers,
            ballHolderId: carrier.id,
            squadFormation: DEFAULT_FORMATION_ID,
            opponentStrength: "normal",
            selectedManager: "José Mourinho",
            playstyle: "low_block",
            passRisk,
            tempo: "high",
            passDelivery,
            scenarioMode: "open_play",
            slotAnchors,
          }).value;
          const primaryIds = new Set(primary.map((l) => l.targetId));

          const allMap = evaluateAllTeammatePassOptions({
            userPlayers,
            opponentPlayers,
            fromId: carrier.id,
            squadFormation: DEFAULT_FORMATION_ID,
            opponentStrength: "normal",
            selectedManager: "José Mourinho",
            playstyle: "low_block",
            passRisk,
            tempo: "high",
            passDelivery,
            scenarioMode: "open_play",
            slotAnchors,
          });

          const secondaryAll = computeSecondaryLanesFromContext({
            userPlayers,
            opponentPlayers,
            fromId: carrier.id,
            squadFormation: DEFAULT_FORMATION_ID,
            opponentStrength: "normal",
            selectedManager: "José Mourinho",
            playstyle: "low_block",
            passRisk,
            tempo: "high",
            passDelivery,
            scenarioMode: "open_play",
            slotAnchors,
            primaryTargetIds: primaryIds,
            isMobile: false,
            showAll: true,
          });

          const reachableIds = new Set([
            ...Array.from(primaryIds),
            ...secondaryAll.map((s) => s.targetId),
          ]);

          for (const [mateId, opt] of Array.from(allMap.entries())) {
            if (opt.evaluation.unlocked) {
              expect(reachableIds.has(mateId)).toBe(true);
            }
          }

          for (const sec of secondaryAll) {
            expect(sec.chancePct).toBe(allMap.get(sec.targetId)?.chancePct);
          }
        }
      }
    }
  });

  it("skips a teammate whose evaluator throws, warns once, and keeps remaining teammates", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const players = [
      { id: "holder", name: "Holder", x: 20, y: 50 },
      { id: "bad_1", name: "Bad1", x: 25, y: 50 },
      { id: "bad_2", name: "Bad2", x: 28, y: 50 },
      { id: "good_1", name: "Good1", x: 35, y: 50 },
    ];

    const res = selectSecondaryLanes({
      userPlayers: players,
      fromId: "holder",
      primaryTargetIds: new Set(),
      isMobile: false,
      showAll: false,
      getOption: (id) => {
        if (id.startsWith("bad_")) throw new Error("boom");
        return {
          targetId: id,
          passMode: "pass",
          evaluation: makeEval(true, 0.85),
          chancePct: 85,
        };
      },
    });

    expect(res.map((r) => r.targetId)).toEqual(["good_1"]);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(errSpy).not.toHaveBeenCalled();

    warnSpy.mockRestore();
    errSpy.mockRestore();
  });

  it("formatPossessionLostBody uses astray wording when onLane is false and original wording when onLane is true", () => {
    const onLaneText = formatPossessionLostBody({
      interceptorName: "ST",
      fromName: "Angelo Stiller",
      toName: "Edinson Cavani",
      chancePct: 70,
      onLane: true,
    });
    expect(onLaneText).toBe("ST won the ball — Angelo Stiller → Edinson Cavani (70%)");

    const offLaneText = formatPossessionLostBody({
      interceptorName: "LW",
      fromName: "Jaap Stam",
      toName: "Benjamin Pavard",
      chancePct: 93,
      onLane: false,
    });
    expect(offLaneText.toLowerCase()).toContain("astray");
    expect(offLaneText).toContain("LW");
    expect(offLaneText.toLowerCase()).not.toContain("intercepted");
  });
});
