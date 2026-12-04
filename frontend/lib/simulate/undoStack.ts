export interface SimUndoInterceptionBanner {
  name: string;
  interceptorId: string | null;
  chance: number;
  point: { x: number; y: number };
  from: { x: number; y: number };
  to: { x: number; y: number };
}

export interface SimUndoShotResult {
  outcome: "goal" | "saved" | "blocked" | "off_target";
  chance: number;
}

export interface SimUndoInteractiveStep {
  userPlayers: any[];
  opponentPlayers: any[];
  ballPos: { x: number; y: number };
  ballHolderId: string;
  passingOptions: any[];
  pathways?: any[];
  insight: string;
}

export interface SimUndoSnapshot {
  interactiveStep: SimUndoInteractiveStep | null;
  manualHolderId: string | null;
  manualBallPos: { x: number; y: number } | null;
  manualInsight: string | null;
  selectedPasserId: string | null;
  selectedPathwayId: string | null;
  sequenceHistory: any[];
  lastPassChancePct: number | null;
  isPlayEnded: boolean;
  interceptionBanner: SimUndoInterceptionBanner | null;
  ownScore: number;
  oppScore: number;
  shotCount: number;
  shotResult: SimUndoShotResult | null;
  shotBallTarget: { x: number; y: number } | null;
  gkSaveTarget: { x: number; y: number } | null;
  blockedDefenderId: string | null;
  recordedPlay: any;
  recordedMoves: any[];
  currentStepIdx: number;
}

export function cloneUndoSnapshot(snapshot: SimUndoSnapshot): SimUndoSnapshot {
  if (typeof structuredClone === "function") {
    return structuredClone(snapshot);
  }
  return JSON.parse(JSON.stringify(snapshot)) as SimUndoSnapshot;
}

export function createUndoStack(): SimUndoSnapshot[] {
  return [];
}

export function pushUndoSnapshot(
  stack: readonly SimUndoSnapshot[],
  snapshot: SimUndoSnapshot
): SimUndoSnapshot[] {
  return [...stack, cloneUndoSnapshot(snapshot)];
}

export function popUndoSnapshot(stack: readonly SimUndoSnapshot[]): {
  snapshot: SimUndoSnapshot | null;
  stack: SimUndoSnapshot[];
} {
  if (stack.length === 0) {
    return { snapshot: null, stack: [] };
  }
  const nextStack = stack.slice(0, -1);
  const top = stack[stack.length - 1];
  return {
    snapshot: cloneUndoSnapshot(top),
    stack: nextStack,
  };
}

export function clearUndoStack(): SimUndoSnapshot[] {
  return [];
}

export function canUndo(stack: readonly SimUndoSnapshot[]): boolean {
  return stack.length > 0;
}
