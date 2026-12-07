export const REMOVED_SCENARIO_IDS = ["throw_in", "free_kick"] as const;

/**
 * Maps any removed scenario id ("throw_in", "free_kick") or empty value
 * to "open_play", leaving all other scenario ids unchanged.
 */
export function normalizeSimulateScenario(mode?: string | null): string {
  if (!mode) return "open_play";
  if ((REMOVED_SCENARIO_IDS as readonly string[]).includes(mode)) {
    return "open_play";
  }
  return mode;
}

