import {
  ENGINE_CONFIG,
  evaluatePass,
  getPlaystyleEffects,
  mapManagerToPlaystyle,
  mapPassDelivery,
  mapPassRisk,
  mapSquadFormation,
  mapTacticalStyleToPlaystyle,
  mapTempo,
  toEngineTeam,
  type DynamicZoneContext,
  type OpponentStrength,
  type PassEvaluation,
  type PitchPlayer,
  type SimScenario,
  type SimulateSlotAnchorPct,
} from "@/lib/engine";
import { toPitchMetres } from "@/lib/engine/adapter";
import { deriveTeamLineHeights } from "@/lib/engine/dynamicZone";

export type UiPassMode = "pass" | "through_ball";

export interface PassOptionContextInput {
  userPlayers: unknown[];
  opponentPlayers: unknown[];
  fromId: string;
  squadFormation: string;
  opponentStrength: OpponentStrength | string;
  selectedManager: string;
  playstyle: string;
  passRisk: string;
  tempo: string;
  passDelivery: string;
  scenarioMode?: SimScenario | string;
  slotAnchors?: Record<string, SimulateSlotAnchorPct>;
}

export interface ResolvedPassOption {
  targetId: string;
  passMode: UiPassMode;
  evaluation: PassEvaluation;
  chancePct: number;
}

function computeExpectedValue(
  holder: PitchPlayer,
  recv: PitchPlayer,
  evalItem: PassEvaluation,
  engineOpps: PitchPlayer[],
  selectedManager: string,
  playstyle: string,
  passRisk: string
): number {
  const progCfg = ENGINE_CONFIG.adapter.progression;
  const primaryRes = mapManagerToPlaystyle(selectedManager);
  const secondaryRes = mapTacticalStyleToPlaystyle(playstyle);
  const riskRes = mapPassRisk(passRisk);
  const pStyleFx = getPlaystyleEffects(primaryRes.value).value;
  const sStyleFx = getPlaystyleEffects(secondaryRes.value).value;
  const secW = ENGINE_CONFIG.adapter.secondaryPlaystyleWeight;
  const blendedDirectness = pStyleFx.directness * (1 - secW) + sStyleFx.directness * secW;
  const riskMin = ENGINE_CONFIG.adapter.passRiskMap.safe;
  const riskMax = ENGINE_CONFIG.adapter.passRiskMap.high;
  const blendedRiskAppetite =
    pStyleFx.riskAppetite * (1 - secW) + sStyleFx.riskAppetite * secW;
  const riskInputNorm = Math.max(
    0,
    Math.min(1, (riskRes.value - riskMin) / Math.max(0.01, riskMax - riskMin))
  );
  const riskNorm = Math.max(
    0,
    Math.min(1, riskInputNorm * 0.65 + blendedRiskAppetite * 0.35)
  );
  const w =
    progCfg.riskExponentMin +
    riskNorm * (progCfg.riskExponentMax - progCfg.riskExponentMin);
  const pitchLen = ENGINE_CONFIG.pitch.lengthM;
  const halfWidth = ENGINE_CONFIG.pitch.widthM / 2;
  const metresGain = Math.max(0, recv.x - holder.x) / 45;
  let brokenLines = 0;
  for (const opp of engineOpps) {
    if (opp.x > holder.x && opp.x <= recv.x) brokenLines += 1;
  }
  const lineBreak = Math.min(1, brokenLines / 4);
  const zoneThreat =
    (recv.x / pitchLen) * 0.7 + (1 - Math.abs(recv.y - halfWidth) / halfWidth) * 0.3;
  const shortLinkPref =
    evalItem.distanceM <= 25 && blendedDirectness < 0.4
      ? (0.4 - blendedDirectness) * 1.4
      : 0;
  const progressionValue = Math.max(
    0.2,
    Math.min(
      1.6,
      progCfg.baseValue +
        progCfg.metresGainWeight *
          (0.35 + blendedDirectness * progCfg.directnessShift) *
          metresGain +
        progCfg.lineBreakBonus * lineBreak +
        progCfg.zoneThreatWeight * zoneThreat +
        shortLinkPref
    )
  );
  return evalItem.successProbability * Math.pow(progressionValue, w);
}

function resolveSinglePair(
  holder: PitchPlayer,
  recv: PitchPlayer,
  engineOpps: PitchPlayer[],
  input: PassOptionContextInput,
  baseCtx: Parameters<typeof evaluatePass>[3],
  delivery: "auto" | "pass" | "throughBall"
): ResolvedPassOption {
  const passEval = evaluatePass(holder, recv, engineOpps, {
    ...baseCtx,
    passType: "pass",
  }).value;

  if (input.scenarioMode === "throw_in" || delivery === "pass") {
    return {
      targetId: recv.player.id,
      passMode: "pass",
      evaluation: passEval,
      chancePct: Math.round(passEval.successProbability * 100),
    };
  }

  const throughEval = evaluatePass(holder, recv, engineOpps, {
    ...baseCtx,
    passType: "throughBall",
  }).value;

  if (delivery === "throughBall") {
    if (throughEval.unlocked && recv.x > holder.x + 2.0) {
      return {
        targetId: recv.player.id,
        passMode: "through_ball",
        evaluation: throughEval,
        chancePct: Math.round(throughEval.successProbability * 100),
      };
    }
    return {
      targetId: recv.player.id,
      passMode: "pass",
      evaluation: passEval,
      chancePct: Math.round(passEval.successProbability * 100),
    };
  }

  // delivery === "auto"
  if (throughEval.unlocked && !passEval.unlocked) {
    return {
      targetId: recv.player.id,
      passMode: "through_ball",
      evaluation: throughEval,
      chancePct: Math.round(throughEval.successProbability * 100),
    };
  }
  if (throughEval.unlocked && passEval.unlocked) {
    const passEv = computeExpectedValue(
      holder,
      recv,
      passEval,
      engineOpps,
      input.selectedManager,
      input.playstyle,
      input.passRisk
    );
    const throughEv = computeExpectedValue(
      holder,
      recv,
      throughEval,
      engineOpps,
      input.selectedManager,
      input.playstyle,
      input.passRisk
    );
    if (throughEv > passEv) {
      return {
        targetId: recv.player.id,
        passMode: "through_ball",
        evaluation: throughEval,
        chancePct: Math.round(throughEval.successProbability * 100),
      };
    }
  }

  return {
    targetId: recv.player.id,
    passMode: "pass",
    evaluation: passEval,
    chancePct: Math.round(passEval.successProbability * 100),
  };
}

export function buildSimDynamicZoneContext(
  engineUsers: PitchPlayer[],
  engineOpps: PitchPlayer[],
  holder: PitchPlayer | undefined,
  slotAnchorsPct?: Record<string, SimulateSlotAnchorPct>
): DynamicZoneContext | undefined {
  if (!holder) return undefined;
  const ownPlayers = engineUsers.map((u) => ({
    x: u.x,
    y: u.y,
    position: u.player.position,
  }));
  const oppPlayers = engineOpps.map((o) => ({
    x: o.x,
    y: o.y,
    position: o.player.position,
  }));
  const { ownLineHeight, oppLineHeight } = deriveTeamLineHeights(
    ownPlayers,
    oppPlayers
  );
  let slotAnchors: DynamicZoneContext["slotAnchors"];
  if (slotAnchorsPct) {
    slotAnchors = {};
    for (const [id, anchor] of Object.entries(slotAnchorsPct)) {
      const m = toPitchMetres(anchor.x, anchor.y);
      slotAnchors[id] = { x: m.x, y: m.y, position: anchor.position };
    }
  }
  return {
    ball: { x: holder.x, y: holder.y },
    phase: "in_possession",
    ownLineHeight,
    oppLineHeight,
    ownPlayers,
    oppPlayers,
    ...(slotAnchors ? { slotAnchors } : {}),
  };
}

function buildContext(input: PassOptionContextInput) {
  const engineUsers = toEngineTeam(input.userPlayers, { isOpponent: false }).value;
  const engineOpps = toEngineTeam(input.opponentPlayers, {
    isOpponent: true,
    opponentStrength: input.opponentStrength,
  }).value;
  const holder = engineUsers.find((p) => p.player.id === input.fromId) || engineUsers[0];
  const delivery = mapPassDelivery(input.passDelivery).value;
  const dynCtx =
    !holder ||
    input.scenarioMode === "throw_in" ||
    input.scenarioMode === "free_kick"
      ? undefined
      : buildSimDynamicZoneContext(
          engineUsers,
          engineOpps,
          holder,
          input.slotAnchors
        );

  const baseCtx: Parameters<typeof evaluatePass>[3] = {
    formation: mapSquadFormation(input.squadFormation).value,
    playstyle: mapManagerToPlaystyle(input.selectedManager).value,
    secondaryPlaystyle: mapTacticalStyleToPlaystyle(input.playstyle).value,
    secondaryPlaystyleWeight: ENGINE_CONFIG.adapter.secondaryPlaystyleWeight,
    riskAppetite: mapPassRisk(input.passRisk).value,
    tempo: mapTempo(input.tempo).value,
    noOffside: input.scenarioMode === "throw_in",
    markingScale: input.scenarioMode === "throw_in" ? 1.35 : 1,
    dynamicZone: dynCtx,
  };

  return { engineUsers, engineOpps, holder, delivery, baseCtx };
}

/**
 * Single source of truth for pass-mode selection and probability evaluation
 * for a specific passer -> receiver pair.
 */
export function resolvePairPassOption(
  input: PassOptionContextInput & { toId: string }
): ResolvedPassOption | null {
  const { engineUsers, engineOpps, holder, delivery, baseCtx } = buildContext(input);
  const recv = engineUsers.find((p) => p.player.id === input.toId);
  if (!holder || !recv || holder.player.id === recv.player.id) return null;
  return resolveSinglePair(holder, recv, engineOpps, input, baseCtx, delivery);
}

/**
 * Evaluates all teammates for the current ball holder using the exact same
 * pass-mode rule as resolvePairPassOption.
 */
export function evaluateAllTeammatePassOptions(
  input: PassOptionContextInput
): Map<string, ResolvedPassOption> {
  const result = new Map<string, ResolvedPassOption>();
  const { engineUsers, engineOpps, holder, delivery, baseCtx } = buildContext(input);
  if (!holder || engineUsers.length < 2) return result;

  for (const recv of engineUsers) {
    if (recv.player.id === holder.player.id) continue;
    const option = resolveSinglePair(holder, recv, engineOpps, input, baseCtx, delivery);
    result.set(recv.player.id, option);
  }
  return result;
}
