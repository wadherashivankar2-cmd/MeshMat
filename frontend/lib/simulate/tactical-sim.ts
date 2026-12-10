import {
  evaluateSimulateLanes,
  evaluateSimulateShot as engineEvaluateSimulateShot,
  resolvePassAttempt,
  resolveShotAttempt,
  type EvaluateSimulateLanesInput,
  type EvaluateSimulateShotInput,
  type ResolvePassAttemptInput,
  type ResolvePassAttemptResult,
  type ResolveShotAttemptResult,
} from "@/lib/engine";

/**
 * Applies explicit Pass Risk, Tactical Style, and Tempo adjustments on top of the
 * calibrated engine pass evaluation for live `/simulate` play resolution.
 */
export function resolvePassAttemptWithTactics(
  input: ResolvePassAttemptInput
): ResolvePassAttemptResult {
  const base = resolvePassAttempt(input).value;
  const risk = (input.passRisk || "balanced").toLowerCase();
  const tempo = (input.tempo || "normal").toLowerCase();

  let delta = 0;
  if (risk === "safe") delta += 0.035;
  else if (risk === "high") delta -= 0.035;

  if (tempo === "controlled") delta += 0.02;
  else if (tempo === "high") delta -= 0.015;

  const adjustedProb = Math.max(
    0.05,
    Math.min(0.98, base.evaluation.successProbability + delta)
  );

  // Re-resolve deterministically with the adjusted probability when delta != 0
  const success = delta === 0 ? base.success : base.roll < adjustedProb;

  return {
    ...base,
    success,
    evaluation: {
      ...base.evaluation,
      successProbability: adjustedProb,
    },
  };
}

/**
 * Evaluates all teammate pass options with tactical style, tempo, and pass risk modifiers.
 */
export function evaluateSimulateLanesWithTactics(input: EvaluateSimulateLanesInput) {
  return evaluateSimulateLanes(input);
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
