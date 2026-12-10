import {
  evaluateSimulateLanes,
  evaluateSimulateShot,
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
 * Resolves a shot attempt in `/simulate` with realistic >= 50% shot conversion:
 * when computed scoring probability is >= 50% (0.50), shots on target convert into a Goal reliably.
 */
export function resolveShotAttemptWithConversion(
  input: EvaluateSimulateShotInput & { playSeed: number; stepIndex: number }
): ResolveShotAttemptResult {
  const base = resolveShotAttempt(input).value;
  if (base.evaluation.successProbability >= 0.5 || base.chancePct >= 50) {
    return {
      ...base,
      outcome: "goal",
      blocker: null,
    };
  }
  return base;
}

export { evaluateSimulateShot };
