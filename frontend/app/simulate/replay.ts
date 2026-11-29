import type { SimPlayerCoordinates } from "@/lib/api";

export const RECORDED_PLAY_VERSION = 1;

export type RecordedActionType = "pass" | "through_ball" | "shot";

export interface RecordedActionStep {
  stepIndex: number;
  actionType: RecordedActionType;
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  mode: string;
  risk: string;
  seed: number;
  scenario: string;
  playstyle: string;
  opponentShape: string;
  outcome: string;
  chancePct?: number;
  interceptorName?: string;
  interceptorId?: string | null;
  interceptionPoint?: { x: number; y: number };
  fromCoords?: { x: number; y: number };
  toCoords?: { x: number; y: number };
  blockedDefenderId?: string | null;
  userPlayers: SimPlayerCoordinates[];
  opponentPlayers: any[];
  ballPos: { x: number; y: number };
  ballHolderId: string;
  ownScore: number;
  oppScore: number;
  insight: string;
  timestampMs: number;
}

export interface RecordedSnapshot {
  userPlayers: SimPlayerCoordinates[];
  opponentPlayers: any[];
  ballPos: { x: number; y: number };
  ballHolderId: string;
  ownScore: number;
  oppScore: number;
}

export interface RecordedPlayState {
  version: number;
  initialState: RecordedSnapshot | null;
  steps: RecordedActionStep[];
}

export function createEmptyRecordedPlay(): RecordedPlayState {
  return {
    version: RECORDED_PLAY_VERSION,
    initialState: null,
    steps: [],
  };
}

/**
 * Validates hydrated persisted recording state. Any version mismatch or malformed payload
 * cleanly resets to an empty recording instead of throwing or polluting live state.
 */
export function parseRecordedPlayState(raw: unknown): RecordedPlayState {
  if (!raw || typeof raw !== "object") {
    return createEmptyRecordedPlay();
  }
  const obj = raw as Partial<RecordedPlayState>;
  if (obj.version !== RECORDED_PLAY_VERSION || !Array.isArray(obj.steps)) {
    return createEmptyRecordedPlay();
  }
  const validSteps = obj.steps.filter(
    (s): s is RecordedActionStep =>
      Boolean(s) &&
      typeof s === "object" &&
      typeof s.stepIndex === "number" &&
      typeof s.actionType === "string" &&
      typeof s.fromId === "string" &&
      typeof s.toId === "string" &&
      typeof s.outcome === "string" &&
      Array.isArray(s.userPlayers) &&
      Array.isArray(s.opponentPlayers) &&
      Boolean(s.ballPos) &&
      typeof s.ballPos.x === "number" &&
      typeof s.ballPos.y === "number" &&
      typeof s.timestampMs === "number"
  );
  if (validSteps.length !== obj.steps.length) {
    return createEmptyRecordedPlay();
  }
  const init = obj.initialState;
  const validInit =
    init &&
    typeof init === "object" &&
    Array.isArray(init.userPlayers) &&
    Array.isArray(init.opponentPlayers) &&
    Boolean(init.ballPos)
      ? init
      : null;

  return {
    version: RECORDED_PLAY_VERSION,
    initialState: validInit,
    steps: validSteps,
  };
}
