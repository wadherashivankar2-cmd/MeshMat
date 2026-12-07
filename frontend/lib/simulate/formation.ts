import { DEFAULT_FORMATION_ID } from "@/lib/formations";

export interface ChooseSimulateFormationInput {
  storedSquadFormationId?: string | null;
  isDemoMode: boolean;
  demoFormationId?: string | null;
}

/**
 * Chooses the active formation for /simulate.
 * In non-demo mode, always uses the formation stored by the squad page,
 * falling back to DEFAULT_FORMATION_ID (4-3-3).
 * In demo mode, keeps the demo formation (default 4-3-3).
 */
export function chooseSimulateFormationId(
  input: ChooseSimulateFormationInput
): string {
  if (input.isDemoMode) {
    return input.demoFormationId || DEFAULT_FORMATION_ID;
  }
  return input.storedSquadFormationId || DEFAULT_FORMATION_ID;
}

