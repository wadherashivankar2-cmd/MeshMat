import { describe, expect, it } from "vitest";
import { SAMPLE_NEUTRAL_XI } from "@/lib/neutral-squad";
import { getOpponent11 } from "@/lib/opponent-shapes";
import { DEFAULT_FORMATION_ID, FORMATIONS } from "@/lib/formations";
import {
  ENGINE_CONFIG,
  evaluatePass,
  mapManagerToPlaystyle,
  mapPassRisk,
  mapSquadFormation,
  mapTacticalStyleToPlaystyle,
  mapTempo,
  resolvePassAttempt,
  toEngineTeam,
} from "@/lib/engine";
import {
  buildSimDynamicZoneContext,
  evaluateAllTeammatePassOptions,
  resolvePairPassOption,
} from "./passMode";

const userPlayers = SAMPLE_NEUTRAL_XI.map((p) => ({
  id: p.id,
  name: p.name,
  number: p.number,
  position: p.position,
  x: p.pitchX ?? 50,
  y: p.pitchY ?? 50,
  role: p.position,
  significantFactor: p.significantFactor,
  strengths: p.strengths,
  weaknesses: p.weaknesses,
  canAlsoPlay: p.canAlsoPlay,
  preferredFoot: p.preferredFoot,
  leadershipRole: p.leadershipRole,
}));

const opponentPlayers = getOpponent11("5_4_1");

function getSlotAnchors() {
  const form = FORMATIONS[DEFAULT_FORMATION_ID] ?? Object.values(FORMATIONS)[0];
  const map: Record<string, { x: number; y: number }> = {};
  SAMPLE_NEUTRAL_XI.forEach((p, idx) => {
    const slot = form?.slots?.[idx];
    if (slot) map[p.id] = { x: slot.x, y: slot.y };
  });
  return map;
}

describe("D24b passMode single source of truth", () => {
  const deliveries = ["auto", "feet", "through"] as const;
  const risks = ["safe", "balanced", "high"] as const;
  const slotAnchors = getSlotAnchors();

  it("never selects through_ball when through-ball is locked and matches resolvePassAttempt probability for every carrier x delivery x risk", () => {
    const engineUsers = toEngineTeam(userPlayers, { isOpponent: false }).value;
    const engineOpps = toEngineTeam(opponentPlayers, {
      isOpponent: true,
      opponentStrength: "Strong",
    }).value;

    for (const carrier of userPlayers) {
      const holder = engineUsers.find((u) => u.player.id === carrier.id)!;
      const dynCtx = buildSimDynamicZoneContext(
        engineUsers,
        engineOpps,
        holder,
        slotAnchors
      );

      for (const passDelivery of deliveries) {
        for (const passRisk of risks) {
          const allMap = evaluateAllTeammatePassOptions({
            userPlayers,
            opponentPlayers,
            fromId: carrier.id,
            squadFormation: DEFAULT_FORMATION_ID,
            opponentStrength: "Strong",
            selectedManager: "José Mourinho",
            playstyle: "low_block",
            passRisk,
            tempo: "normal",
            passDelivery,
            scenarioMode: "open_play",
            slotAnchors,
          });

          expect(allMap.size).toBe(userPlayers.length - 1);

          for (const tm of userPlayers) {
            if (tm.id === carrier.id) continue;

            const opt = allMap.get(tm.id)!;
            expect(opt).toBeDefined();

            const single = resolvePairPassOption({
              userPlayers,
              opponentPlayers,
              fromId: carrier.id,
              toId: tm.id,
              squadFormation: DEFAULT_FORMATION_ID,
              opponentStrength: "Strong",
              selectedManager: "José Mourinho",
              playstyle: "low_block",
              passRisk,
              tempo: "normal",
              passDelivery,
              scenarioMode: "open_play",
              slotAnchors,
            });
            expect(single).toEqual(opt);

            const recv = engineUsers.find((u) => u.player.id === tm.id)!;
            const throughEval = evaluatePass(holder, recv, engineOpps, {
              passType: "throughBall",
              formation: mapSquadFormation(DEFAULT_FORMATION_ID).value,
              playstyle: mapManagerToPlaystyle("José Mourinho").value,
              secondaryPlaystyle: mapTacticalStyleToPlaystyle("low_block").value,
              secondaryPlaystyleWeight: ENGINE_CONFIG.adapter.secondaryPlaystyleWeight,
              riskAppetite: mapPassRisk(passRisk).value,
              tempo: mapTempo("normal").value,
              noOffside: false,
              markingScale: 1,
              dynamicZone: dynCtx,
            }).value;

            if (!throughEval.unlocked) {
              expect(opt.passMode).toBe("pass");
            }

            const executed = resolvePassAttempt({
              userPlayers,
              opponentPlayers,
              fromId: carrier.id,
              toId: tm.id,
              passType: opt.passMode === "through_ball" ? "throughBall" : "pass",
              squadFormation: DEFAULT_FORMATION_ID,
              opponentStrength: "Strong",
              selectedManager: "José Mourinho",
              playstyle: "low_block",
              passRisk,
              tempo: "normal",
              playSeed: 16,
              stepIndex: 0,
              scenarioMode: "open_play",
              slotAnchors,
            }).value;

            expect(executed.evaluation.successProbability).toBe(
              opt.evaluation.successProbability
            );
            expect(Math.round(executed.evaluation.successProbability * 100)).toBe(
              opt.chancePct
            );
          }
        }
      }
    }
  });

  it("regression: Stam -> Pavard with through delivery and high risk resolves as pass (~93%), not through_ball (~27%)", () => {
    const opt = resolvePairPassOption({
      userPlayers,
      opponentPlayers,
      fromId: "ply_04",
      toId: "ply_02",
      squadFormation: DEFAULT_FORMATION_ID,
      opponentStrength: "Strong",
      selectedManager: "José Mourinho",
      playstyle: "low_block",
      passRisk: "high",
      tempo: "normal",
      passDelivery: "through",
      scenarioMode: "open_play",
      slotAnchors,
    });
    expect(opt).not.toBeNull();
    expect(opt!.passMode).toBe("pass");
    expect(opt!.chancePct).toBe(93);
  });
});
