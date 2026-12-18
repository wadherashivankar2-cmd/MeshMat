import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  createTeamEntryTransitionController,
  ENTRY_TRANSITION_TIMINGS,
  generateTelstarPuzzlePanels,
  isTeamEntryTransitionActive,
  prefersReducedMotionNow,
  registerTeamEntryTransitionHostForTest,
  triggerTeamEntryFootballTransition,
  type TransitionHostState,
} from "./TeamEntryFootballTransition";

describe("TeamEntryFootballTransition", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    registerTeamEntryTransitionHostForTest(null);
  });

  afterEach(() => {
    registerTeamEntryTransitionHostForTest(null);
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("respects prefers-reduced-motion: reduce by skipping puzzle/zoom/flash and routing to /squad after ~150ms crossfade", () => {
    vi.stubGlobal("window", {
      innerWidth: 1280,
      innerHeight: 720,
      matchMedia: vi.fn((query: string) => ({
        matches: query === "(prefers-reduced-motion: reduce)",
      })),
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
    });

    expect(prefersReducedMotionNow()).toBe(true);

    const observedPhases: string[] = [];
    const stateHistory: TransitionHostState[] = [];
    const controller = createTeamEntryTransitionController((state) => {
      stateHistory.push(state);
      observedPhases.push(state.phase);
    });

    registerTeamEntryTransitionHostForTest((payload) => {
      controller.start(payload);
    });

    const onNavigate = vi.fn();
    const onBeforeNavigate = vi.fn();

    triggerTeamEntryFootballTransition({
      targetPath: "/squad",
      onNavigate,
      onBeforeNavigate,
    });

    // Immediately enters reduced crossfade, skipping assembling/shooting/flash
    expect(isTeamEntryTransitionActive()).toBe(true);
    expect(observedPhases).toEqual(["reduced_in"]);
    expect(stateHistory.at(-1)?.snapshots).toEqual([]);
    expect(stateHistory.at(-1)?.flashActive).toBe(false);
    expect(onNavigate).not.toHaveBeenCalled();

    // Before 150ms: still fading in
    vi.advanceTimersByTime(100);
    expect(onNavigate).not.toHaveBeenCalled();

    // At 150ms: navigates to /squad and invokes cleanup hook
    vi.advanceTimersByTime(50);
    expect(onBeforeNavigate).toHaveBeenCalledTimes(1);
    expect(onNavigate).toHaveBeenCalledTimes(1);
    expect(onNavigate).toHaveBeenCalledWith("/squad");
    expect(observedPhases).not.toContain("assembling");
    expect(observedPhases).not.toContain("shooting");

    // Once /squad mounts, fades out in 150ms and resets lock
    controller.notifyPathname("/squad");
    expect(observedPhases).toContain("reduced_out");

    vi.advanceTimersByTime(ENTRY_TRANSITION_TIMINGS.reducedFadeMs);
    expect(stateHistory.at(-1)?.phase).toBe("idle");
    expect(isTeamEntryTransitionActive()).toBe(false);

    controller.dispose();
  });

  it("executes full 3-phase puzzle assembly -> shoot -> whiteout -> /squad reveal and locks double-submit", () => {
    const mockElements = [
      {
        getBoundingClientRect: () => ({ left: 100, top: 80, width: 160, height: 44, right: 260, bottom: 124 }),
        innerText: "Create Team",
        getAttribute: () => null,
      },
      {
        getBoundingClientRect: () => ({ left: 420, top: 180, width: 220, height: 48, right: 640, bottom: 228 }),
        innerText: "Enter Squad Workspace",
        getAttribute: () => null,
      },
      {
        getBoundingClientRect: () => ({ left: 900, top: 220, width: 180, height: 90, right: 1080, bottom: 310 }),
        innerText: "Team Code",
        getAttribute: () => null,
      },
      {
        getBoundingClientRect: () => ({ left: 260, top: 480, width: 240, height: 140, right: 500, bottom: 620 }),
        innerText: "Squad Preview",
        getAttribute: () => null,
      },
    ];

    vi.stubGlobal("document", {
      querySelectorAll: vi.fn(() => mockElements),
    });
    vi.stubGlobal("window", {
      innerWidth: 1280,
      innerHeight: 720,
      matchMedia: vi.fn(() => ({ matches: false })),
      getComputedStyle: vi.fn(() => ({
        display: "flex",
        visibility: "visible",
        opacity: "1",
        backgroundColor: "rgb(15, 23, 42)",
        borderColor: "rgb(51, 65, 85)",
        borderRadius: "12px",
      })),
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
    });

    const observed: TransitionHostState[] = [];
    const controller = createTeamEntryTransitionController((state) => {
      observed.push(state);
    });
    registerTeamEntryTransitionHostForTest((payload) => {
      controller.start(payload);
    });

    const onNavigate = vi.fn();
    const onBeforeNavigate = vi.fn();

    triggerTeamEntryFootballTransition({
      targetPath: "/squad",
      onNavigate,
      onBeforeNavigate,
    });

    // Double-submit attempt while active is ignored
    triggerTeamEntryFootballTransition({
      targetPath: "/squad",
      onNavigate,
      onBeforeNavigate,
    });

    expect(isTeamEntryTransitionActive()).toBe(true);
    expect(observed[0]?.phase).toBe("assembling");
    expect(observed[0]?.snapshots.length).toBeGreaterThanOrEqual(4);

    // Phase 2 begins at 860ms
    vi.advanceTimersByTime(ENTRY_TRANSITION_TIMINGS.phase1AssembleMs);
    expect(observed.at(-1)?.phase).toBe("shooting");
    expect(observed.at(-1)?.flashActive).toBe(false);
    expect(onNavigate).not.toHaveBeenCalled();

    // Radial whiteout flash triggers near end of shoot
    vi.advanceTimersByTime(
      ENTRY_TRANSITION_TIMINGS.phase2TotalMs - ENTRY_TRANSITION_TIMINGS.flashLeadMs
    );
    expect(observed.at(-1)?.flashActive).toBe(true);
    expect(onNavigate).not.toHaveBeenCalled();

    // Peak whiteout triggers navigation to /squad
    vi.advanceTimersByTime(ENTRY_TRANSITION_TIMINGS.flashLeadMs);
    expect(observed.at(-1)?.phase).toBe("navigating");
    expect(onBeforeNavigate).toHaveBeenCalledTimes(1);
    expect(onNavigate).toHaveBeenCalledTimes(1);
    expect(onNavigate).toHaveBeenCalledWith("/squad");

    // Simulate /squad mount and smooth dissolve
    controller.notifyPathname("/squad");
    expect(observed.at(-1)?.phase).toBe("revealing");

    vi.advanceTimersByTime(ENTRY_TRANSITION_TIMINGS.phase3DissolveMs);
    expect(observed.at(-1)?.phase).toBe("idle");
    expect(isTeamEntryTransitionActive()).toBe(false);

    controller.dispose();
  });

  it("cleans up all timers on unmount/dispose so navigation never stalls", () => {
    const controller = createTeamEntryTransitionController(() => {});
    const onNavigate = vi.fn();

    controller.start({
      targetPath: "/squad",
      onNavigate,
      snapshots: [],
      reducedMotion: false,
    });

    controller.dispose();
    vi.advanceTimersByTime(5000);
    expect(onNavigate).not.toHaveBeenCalled();
    expect(isTeamEntryTransitionActive()).toBe(false);
  });

  it("generates distinct pentagonal & hexagonal SVG football puzzle panels inside the sphere", () => {
    const panels = generateTelstarPuzzlePanels();
    const pentagons = panels.filter((p) => p.isPentagon);
    const hexagons = panels.filter((p) => !p.isPentagon);

    expect(pentagons.length).toBeGreaterThanOrEqual(4);
    expect(hexagons.length).toBeGreaterThanOrEqual(8);

    for (const panel of panels) {
      const coords = panel.points.split(" ").map((pair) => pair.split(",").map(Number));
      expect(coords.length).toBe(panel.isPentagon ? 5 : 6);
      for (const [x, y] of coords) {
        expect(Number.isFinite(x)).toBe(true);
        expect(Number.isFinite(y)).toBe(true);
        expect(Math.hypot(x - 100, y - 100)).toBeLessThanOrEqual(88.5);
      }
    }
  });

  it("is wired exclusively to team-creation enter actions and leaves navbar /squad links instant", () => {
    const createModalSrc = fs.readFileSync(
      path.resolve(process.cwd(), "components/modals/create-team-modal.tsx"),
      "utf8"
    );
    const tokenModalSrc = fs.readFileSync(
      path.resolve(process.cwd(), "components/modals/token-team-picker-modal.tsx"),
      "utf8"
    );
    const appShellSrc = fs.readFileSync(
      path.resolve(process.cwd(), "components/app-shell.tsx"),
      "utf8"
    );
    const joinModalSrc = fs.readFileSync(
      path.resolve(process.cwd(), "components/modals/join-team-modal.tsx"),
      "utf8"
    );

    expect(createModalSrc).toContain("triggerTeamEntryFootballTransition");
    expect(tokenModalSrc).toContain("triggerTeamEntryFootballTransition");
    expect(appShellSrc).toContain("<TeamEntryFootballTransition />");
    expect(joinModalSrc).not.toContain("triggerTeamEntryFootballTransition");
  });
});
