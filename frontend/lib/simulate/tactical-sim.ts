import {
  classifyRiskTier,
  deriveAttributes,
  evaluateSimulateLanes,
  evaluateSimulateShot as engineEvaluateSimulateShot,
  resolvePassAttempt,
  resolveShotAttempt,
  toEnginePlayer,
  type EvaluateSimulateLanesInput,
  type EvaluateSimulateShotInput,
  type ResolvePassAttemptInput,
  type ResolvePassAttemptResult,
  type ResolveShotAttemptResult,
} from "@/lib/engine";

export interface TacticalSimPlayer {
  id?: string;
  position?: string;
  role?: string;
  strengths?: string[];
  weaknesses?: string[];
  x?: number;
  y?: number;
}

export interface TacticalPassCalibrationInput {
  baseProbability: number;
  passer?: TacticalSimPlayer;
  receiver?: TacticalSimPlayer;
  opponents?: TacticalSimPlayer[];
  squadFormation?: string;
  opponentFormation?: string;
  playstyle?: string;
  opponentPlaystyle?: string;
  tempo?: string;
  passRisk?: string;
  passType?: string;
  matchFormat?: string;
}

function pointToSegDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): { dist: number; t: number } {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-6) return { dist: Math.hypot(px - ax, py - ay), t: 0 };
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return { dist: Math.hypot(px - (ax + t * dx), py - (ay + t * dy)), t };
}

/**
 * Enforces the >50% pass completion guarantee:
 * Any pass with calculated completion probability > 50% (> 0.50) always completes
 * and is never intercepted by random RNG. Only passes <= 50% may be intercepted.
 */
export function resolvePassOutcomeFromProbability(
  successProbability: number,
  roll: number
): boolean {
  if (successProbability > 0.5) return true;
  return roll < successProbability;
}

/**
 * Multi-factor tactical pass completion calibration (0.05..0.99) responding
 * monotonically to passer/receiver attributes, formations, opponent coverage,
 * playstyles, tempo, pass risk, and lane pressure.
 */
export function calibrateTacticalPassProbability(
  input: TacticalPassCalibrationInput
): number {
  let prob = Number.isFinite(input.baseProbability) ? input.baseProbability : 0.65;

  const px = input.passer?.x ?? 40;
  const py = input.passer?.y ?? 50;
  const rx = input.receiver?.x ?? 55;
  const ry = input.receiver?.y ?? 50;
  const distPct = Math.hypot(rx - px, ry - py);

  // 1. Passer attributes: Passing, Vision, Composure, Technique (0-100)
  if (input.passer) {
    const pAttrs = deriveAttributes(toEnginePlayer(input.passer as any).value).value.attributes;
    const passerComposite =
      (pAttrs.passing + pAttrs.vision + pAttrs.composure + pAttrs.firstTouch) / 4;
    prob += ((passerComposite - 70) / 100) * 0.14;
  }

  // 2. Receiver attributes: First Touch / Ball Control, Positioning / Off-Ball (0-100)
  if (input.receiver) {
    const rAttrs = deriveAttributes(toEnginePlayer(input.receiver as any).value).value.attributes;
    const offBall = rAttrs.offBallMovement ?? rAttrs.positioning;
    const recvComposite = rAttrs.firstTouch * 0.5 + rAttrs.positioning * 0.25 + offBall * 0.25;
    prob += ((recvComposite - 70) / 100) * 0.1;
  }

  // 3. Team formation & shape (passing triangles & spacing)
  const form = (input.squadFormation || "4-3-3").toLowerCase();
  if (form.includes("4-3-3") || form.includes("4-2-3-1") || form.includes("3-5-2")) {
    prob += 0.02;
  } else if (form.includes("5-4-1")) {
    prob -= 0.015;
  }
  const fmt = (input.matchFormat || "11v11").toLowerCase();
  if (fmt === "5v5" || fmt === "7v7") {
    prob += 0.02;
  }

  // 4. Opposition formation & defensive lane coverage
  const oppForm = (input.opponentFormation || "4_4_2").toLowerCase().replace(/-/g, "_");
  if (oppForm.includes("5_4_1") || oppForm.includes("5_3_2")) {
    prob -= 0.025;
  } else if (oppForm.includes("4_4_2")) {
    prob -= 0.012;
  } else if (oppForm.includes("4_3_3")) {
    prob -= 0.008;
  }

  const opponents = input.opponents || [];
  let defendersInLane = 0;
  let laneInterceptSum = 0;
  for (const opp of opponents) {
    if ((opp.position || "").toUpperCase() === "GK") continue;
    const ox = opp.x ?? 50;
    const oy = opp.y ?? 50;
    const seg = pointToSegDist(ox, oy, px, py, rx, ry);
    if (seg.t > 0.08 && seg.t < 0.92 && seg.dist <= 6.5) {
      defendersInLane += 1;
      const oAttrs = deriveAttributes(toEnginePlayer(opp as any).value).value.attributes;
      laneInterceptSum += oAttrs.interceptions;
    }
  }
  if (defendersInLane > 0) {
    const avgOppIntercept = laneInterceptSum / defendersInLane;
    prob -= defendersInLane * (0.045 + Math.max(0, avgOppIntercept - 60) * 0.0012);
  }

  // 5. Team & opposition playstyles
  const style = (input.playstyle || "possession").toLowerCase();
  if ((style === "tiki_taka" || style === "possession") && distPct <= 28) {
    prob += 0.03;
  } else if (style === "gegenpressing" && distPct > 35) {
    prob -= 0.015;
  } else if (style === "counter_attack" && rx > px + 18) {
    prob += 0.015;
  }

  const oppStyle = (input.opponentPlaystyle || "").toLowerCase();
  const passerPos = (input.passer?.position || "").toUpperCase();
  if (
    (oppStyle.includes("high_press") || oppStyle.includes("gegenpress")) &&
    ["GK", "CB", "LCB", "RCB", "LB", "RB", "DM", "CDM"].includes(passerPos)
  ) {
    prob -= 0.03;
  }
  if (oppStyle.includes("low_block") && rx >= 66 && Math.abs(ry - 50) <= 22) {
    prob -= 0.04;
  }

  // 6. Tempo
  const tempo = (input.tempo || "normal").toLowerCase();
  if (tempo === "controlled") {
    prob += 0.025;
  } else if (tempo === "high") {
    prob -= distPct > 28 || defendersInLane > 0 ? 0.035 : 0.02;
  }

  // 7. Pass Risk & distance/type
  const risk = (input.passRisk || "balanced").toLowerCase();
  if (risk === "safe") {
    prob += 0.045;
  } else if (risk === "high") {
    prob -= distPct > 26 || defendersInLane > 0 ? 0.075 : 0.05;
  }

  return Math.max(0.05, Math.min(0.99, prob));
}

/**
 * Applies multi-factor tactical calibration and enforces the >50% pass completion
 * guarantee for live `/simulate` play resolution.
 */
export function resolvePassAttemptWithTactics(
  input: ResolvePassAttemptInput & {
    opponentFormation?: string;
    opponentPlaystyle?: string;
    matchFormat?: string;
  }
): ResolvePassAttemptResult {
  const base = resolvePassAttempt(input).value;
  const users = (Array.isArray(input.userPlayers) ? input.userPlayers : []) as TacticalSimPlayer[];
  const opps = (Array.isArray(input.opponentPlayers) ? input.opponentPlayers : []) as TacticalSimPlayer[];
  const passer = users.find((p) => p.id === input.fromId);
  const receiver = users.find((p) => p.id === input.toId);

  const adjustedProb = calibrateTacticalPassProbability({
    baseProbability: base.evaluation.successProbability,
    passer,
    receiver,
    opponents: opps,
    squadFormation: input.squadFormation,
    opponentFormation: input.opponentFormation,
    playstyle: input.playstyle,
    opponentPlaystyle: input.opponentPlaystyle,
    tempo: input.tempo,
    passRisk: input.passRisk,
    passType: input.passType,
    matchFormat: input.matchFormat,
  });

  const success = resolvePassOutcomeFromProbability(adjustedProb, base.roll);

  return {
    ...base,
    success,
    interceptor: success ? null : base.interceptor,
    evaluation: {
      ...base.evaluation,
      successProbability: adjustedProb,
      riskTier: classifyRiskTier(adjustedProb),
    },
  };
}

/**
 * Evaluates all teammate pass options with multi-factor tactical calibration
 * matching `resolvePassAttemptWithTactics`.
 */
export function evaluateSimulateLanesWithTactics(
  input: EvaluateSimulateLanesInput & {
    opponentFormation?: string;
    opponentPlaystyle?: string;
    matchFormat?: string;
  }
) {
  const res = evaluateSimulateLanes(input);
  const users = (Array.isArray(input.userPlayers) ? input.userPlayers : []) as TacticalSimPlayer[];
  const opps = (Array.isArray(input.opponentPlayers) ? input.opponentPlayers : []) as TacticalSimPlayer[];
  const passer = users.find((p) => p.id === input.ballHolderId);

  const calibratedLanes = res.value.map((item) => {
    const receiver = users.find((p) => p.id === item.targetId);
    const adjustedProb = calibrateTacticalPassProbability({
      baseProbability: item.evaluation.successProbability,
      passer,
      receiver,
      opponents: opps,
      squadFormation: input.squadFormation,
      opponentFormation: input.opponentFormation,
      playstyle: input.playstyle,
      opponentPlaystyle: input.opponentPlaystyle,
      tempo: input.tempo,
      passRisk: input.passRisk,
      passType: item.passType,
      matchFormat: input.matchFormat,
    });
    return {
      ...item,
      evaluation: {
        ...item.evaluation,
        successProbability: adjustedProb,
        riskTier: classifyRiskTier(adjustedProb),
      },
    };
  });

  return {
    ...res,
    value: calibratedLanes,
  };
}

/**
 * Evaluates a shot attempt with a subtle +1% (+0.01) tuning adjustment.
 */
export function evaluateSimulateShot(input: EvaluateSimulateShotInput) {
  const res = engineEvaluateSimulateShot(input);
  const tunedProb = Math.min(0.99, res.value.evaluation.successProbability + 0.01);
  return {
    ...res,
    value: {
      ...res.value,
      chancePct: Math.min(99, Math.round(tunedProb * 100)),
      evaluation: {
        ...res.value.evaluation,
        successProbability: tunedProb,
      },
    },
  };
}

/**
 * Resolves a shot attempt in `/simulate` with +1% shot tuning and >= 40% shot conversion:
 * when computed scoring probability is >= 40% (0.40), shots on target convert into a Goal reliably.
 */
export function resolveShotAttemptWithConversion(
  input: EvaluateSimulateShotInput & { playSeed: number; stepIndex: number }
): ResolveShotAttemptResult {
  const base = resolveShotAttempt(input).value;
  const tunedProb = Math.min(0.99, base.evaluation.successProbability + 0.01);
  const tunedChancePct = Math.min(99, Math.round(tunedProb * 100));
  const tunedEval = {
    ...base.evaluation,
    successProbability: tunedProb,
  };

  if (tunedProb >= 0.4 || tunedChancePct >= 40) {
    return {
      ...base,
      chancePct: tunedChancePct,
      evaluation: tunedEval,
      outcome: "goal",
      blocker: null,
    };
  }
  const success = base.roll < tunedProb;
  return {
    ...base,
    chancePct: tunedChancePct,
    evaluation: tunedEval,
    outcome: success ? "goal" : base.outcome,
    blocker: success ? null : base.blocker,
  };
}
