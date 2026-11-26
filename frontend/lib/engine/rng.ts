import type { EngineResult } from "./types";

export type SeededRng = () => number;

export function mulberry32(seed: number): SeededRng {
  let state = (Number.isFinite(seed) ? seed >>> 0 : 1) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface EventOutcome {
  success: boolean;
  roll: number;
  probability: number;
}

export function resolveEvent(
  probInput: number,
  rngInput?: SeededRng
): EngineResult<EventOutcome> {
  const warnings: string[] = [];
  let prob = probInput;
  if (typeof prob !== "number" || !Number.isFinite(prob)) {
    prob = 0.5;
    warnings.push(`Invalid probability "${String(probInput)}"; fell back to 0.5.`);
  }
  const clampedProb = Math.max(0, Math.min(1, prob));

  const rng = typeof rngInput === "function" ? rngInput : mulberry32(1);
  if (typeof rngInput !== "function") {
    warnings.push("Missing rng function; used deterministic fallback seed 1.");
  }

  const roll = rng();
  return {
    value: {
      success: roll < clampedProb,
      roll,
      probability: clampedProb,
    },
    warnings,
  };
}
