import { describe, expect, it } from "vitest";
import {
  canUndo,
  clearUndoStack,
  createUndoStack,
  popUndoSnapshot,
  pushUndoSnapshot,
  type SimUndoSnapshot,
} from "./undoStack";

function makeSnapshot(overrides: Partial<SimUndoSnapshot> = {}): SimUndoSnapshot {
  return {
    interactiveStep: {
      userPlayers: [
        { id: "ply_01", name: "GK", x: 8, y: 50, position: "GK" },
        { id: "ply_06", name: "CM", x: 42, y: 45, position: "CM" },
      ],
      opponentPlayers: [
        { id: "opp_01", name: "Opp GK", x: 92, y: 50, position: "GK" },
        { id: "opp_09", name: "Opp ST", x: 65, y: 48, position: "ST" },
      ],
      ballPos: { x: 43.8, y: 47 },
      ballHolderId: "ply_06",
      passingOptions: [],
      pathways: [{ id: "pw_1", from: "ply_06", to: "ply_09" }],
      insight: "Initial state",
    },
    manualHolderId: "ply_06",
    manualBallPos: { x: 43.8, y: 47 },
    manualInsight: "Initial state",
    selectedPasserId: null,
    selectedPathwayId: null,
    sequenceHistory: [],
    lastPassChancePct: null,
    isPlayEnded: false,
    interceptionBanner: null,
    ownScore: 0,
    oppScore: 0,
    shotCount: 0,
    shotResult: null,
    shotBallTarget: null,
    gkSaveTarget: null,
    blockedDefenderId: null,
    recordedPlay: { version: 1, initialState: null, steps: [] },
    recordedMoves: [],
    currentStepIdx: 0,
    ...overrides,
  };
}

describe("D24c undoStack", () => {
  it("pushes and pops snapshots in LIFO order and returns equal restored state", () => {
    let stack = createUndoStack();
    expect(canUndo(stack)).toBe(false);

    const first = makeSnapshot({ manualHolderId: "ply_01", ownScore: 0 });
    const second = makeSnapshot({
      manualHolderId: "ply_06",
      ownScore: 1,
      sequenceHistory: [{ stepIndex: 1 }],
      lastPassChancePct: 84,
    });

    stack = pushUndoSnapshot(stack, first);
    stack = pushUndoSnapshot(stack, second);
    expect(stack).toHaveLength(2);
    expect(canUndo(stack)).toBe(true);

    const pop1 = popUndoSnapshot(stack);
    expect(pop1.snapshot).toEqual(second);
    expect(pop1.stack).toHaveLength(1);

    const pop2 = popUndoSnapshot(pop1.stack);
    expect(pop2.snapshot).toEqual(first);
    expect(pop2.stack).toHaveLength(0);
    expect(canUndo(pop2.stack)).toBe(false);
  });

  it("deep-clones snapshots so later mutations do not corrupt stored state", () => {
    const original = makeSnapshot();
    const stack = pushUndoSnapshot(createUndoStack(), original);

    original.interactiveStep!.userPlayers[0].x = 99;
    original.sequenceHistory.push({ stepIndex: 99 });

    const { snapshot } = popUndoSnapshot(stack);
    expect(snapshot?.interactiveStep?.userPlayers[0].x).toBe(8);
    expect(snapshot?.sequenceHistory).toHaveLength(0);
  });

  it("clearUndoStack empties the stack", () => {
    let stack = createUndoStack();
    stack = pushUndoSnapshot(stack, makeSnapshot());
    stack = pushUndoSnapshot(stack, makeSnapshot({ ownScore: 2 }));
    expect(stack).toHaveLength(2);

    stack = clearUndoStack();
    expect(stack).toHaveLength(0);
    expect(canUndo(stack)).toBe(false);
  });

  it("undo after a failed pass restores holder, positions, step index, and score", () => {
    const beforeFail = makeSnapshot({
      manualHolderId: "ply_06",
      ownScore: 1,
      oppScore: 0,
      sequenceHistory: [{ stepIndex: 1 }],
      isPlayEnded: false,
      interceptionBanner: null,
      interactiveStep: {
        userPlayers: [{ id: "ply_06", name: "CM", x: 45, y: 50, position: "CM" }],
        opponentPlayers: [{ id: "opp_06", name: "Opp CM", x: 58, y: 52, position: "CM" }],
        ballPos: { x: 46.8, y: 52 },
        ballHolderId: "ply_06",
        passingOptions: [],
        pathways: [],
        insight: "Step 1 complete",
      },
    });

    const stack = pushUndoSnapshot(createUndoStack(), beforeFail);

    // Simulate failed pass mutating state (holder cleared, opp moved to intercept, play ended)
    const { snapshot } = popUndoSnapshot(stack);
    expect(snapshot).not.toBeNull();
    expect(snapshot!.manualHolderId).toBe("ply_06");
    expect(snapshot!.interactiveStep?.ballHolderId).toBe("ply_06");
    expect(snapshot!.interactiveStep?.userPlayers[0]).toMatchObject({ id: "ply_06", x: 45, y: 50 });
    expect(snapshot!.interactiveStep?.opponentPlayers[0]).toMatchObject({ id: "opp_06", x: 58, y: 52 });
    expect(snapshot!.sequenceHistory).toHaveLength(1);
    expect(snapshot!.ownScore).toBe(1);
    expect(snapshot!.oppScore).toBe(0);
    expect(snapshot!.isPlayEnded).toBe(false);
    expect(snapshot!.interceptionBanner).toBeNull();
  });

  it("repeated undo reaches the first state and then becomes a no-op", () => {
    const s0 = makeSnapshot({ manualHolderId: "ply_01", sequenceHistory: [], ownScore: 0 });
    const s1 = makeSnapshot({ manualHolderId: "ply_04", sequenceHistory: [{ stepIndex: 1 }], ownScore: 0 });
    const s2 = makeSnapshot({ manualHolderId: "ply_06", sequenceHistory: [{ stepIndex: 1 }, { stepIndex: 2 }], ownScore: 1 });

    let stack = createUndoStack();
    stack = pushUndoSnapshot(stack, s0);
    stack = pushUndoSnapshot(stack, s1);
    stack = pushUndoSnapshot(stack, s2);

    let res = popUndoSnapshot(stack);
    expect(res.snapshot).toEqual(s2);
    res = popUndoSnapshot(res.stack);
    expect(res.snapshot).toEqual(s1);
    res = popUndoSnapshot(res.stack);
    expect(res.snapshot).toEqual(s0);
    expect(res.stack).toHaveLength(0);

    // Further undo on empty stack is a no-op
    const noop = popUndoSnapshot(res.stack);
    expect(noop.snapshot).toBeNull();
    expect(noop.stack).toEqual([]);
    expect(canUndo(noop.stack)).toBe(false);
  });
});
