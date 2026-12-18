import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  captureVisibleEntrySnapshotsWithElements,
  createTeamEntryTransitionController,
  ENTRY_TRANSITION_TIMINGS,
  generateTelstarPuzzlePanels,
  isTeamEntryTransitionActive,
  prefersReducedMotionNow,
  registerTeamEntryTransitionHostForTest,
  restoreOriginalElements,
  triggerTeamEntryFootballTransition,
  type TransitionHostState,
} from "./TeamEntryFootballTransition";

interface MockDomElement {
  tagName: string;
  innerText: string;
  rect: { left: number; top: number; width: number; height: number; right: number; bottom: number };
  attrs: Map<string, string>;
  styleObj: Record<string, string>;
  childrenList: MockDomElement[];
  closestSelector?: string | null;
  getBoundingClientRect: () => MockDomElement["rect"];
  getAttribute: (k: string) => string | null;
  setAttribute: (k: string, v: string) => void;
  removeAttribute: (k: string) => void;
  contains: (other: unknown) => boolean;
  closest: (sel: string) => MockDomElement | null;
}

function makeMockElement(opts: {
  tagName: string;
  text: string;
  left: number;
  top: number;
  width: number;
  height: number;
  display?: string;
  visibility?: string;
  opacity?: string;
  childrenList?: MockDomElement[];
  closestSelector?: string | null;
}): MockDomElement {
  const attrs = new Map<string, string>();
  const childrenList = opts.childrenList ?? [];
  const rect = {
    left: opts.left,
    top: opts.top,
    width: opts.width,
    height: opts.height,
    right: opts.left + opts.width,
    bottom: opts.top + opts.height,
  };
  const el: MockDomElement = {
    tagName: opts.tagName,
    innerText: opts.text,
    rect,
    attrs,
    styleObj: {
      display: opts.display ?? "flex",
      visibility: opts.visibility ?? "visible",
      opacity: opts.opacity ?? "1",
      backgroundColor: "rgb(15, 23, 42)",
      backgroundImage: "none",
      color: "rgb(248, 250, 252)",
      borderColor: "rgb(51, 65, 85)",
      borderRadius: "12px",
      boxShadow: "none",
    },
    childrenList,
    closestSelector: opts.closestSelector ?? null,
    getBoundingClientRect: () => rect,
    getAttribute: (k: string) => attrs.get(k) ?? null,
    setAttribute: (k: string, v: string) => {
      attrs.set(k, v);
    },
    removeAttribute: (k: string) => {
      attrs.delete(k);
    },
    contains: (other: unknown) => {
      if (other === el) return true;
      return childrenList.some((c) => c === other || c.contains(other));
    },
    closest: (sel: string) => (opts.closestSelector === sel ? el : null),
  };
  return el;
}

function setupMockDocument(elements: MockDomElement[]) {
  const rootAttrs = new Map<string, string>();
  const documentElement = {
    attrs: rootAttrs,
    setAttribute: (k: string, v: string) => rootAttrs.set(k, v),
    removeAttribute: (k: string) => rootAttrs.delete(k),
    getAttribute: (k: string) => rootAttrs.get(k) ?? null,
  };

  vi.stubGlobal("document", {
    documentElement,
    querySelectorAll: vi.fn((selector: string) => {
      if (selector.includes("data-team-entry-hidden")) {
        return elements.filter(
          (e) => e.attrs.has("data-team-entry-hidden") || e.attrs.has("data-team-entry-captured")
        );
      }
      return elements;
    }),
  });

  vi.stubGlobal("window", {
    innerWidth: 1280,
    innerHeight: 720,
    matchMedia: vi.fn(() => ({ matches: false })),
    getComputedStyle: vi.fn((el: MockDomElement) => el.styleObj),
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
  });

  return { documentElement };
}

describe("TeamEntryFootballTransition", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    registerTeamEntryTransitionHostForTest(null);
  });

  afterEach(() => {
    restoreOriginalElements();
    registerTeamEntryTransitionHostForTest(null);
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("respects prefers-reduced-motion: reduce by skipping puzzle/zoom/flash, keeping originals visible, and routing to /squad after ~150ms crossfade", () => {
    const rootAttrs = new Map<string, string>();
    vi.stubGlobal("document", {
      documentElement: {
        setAttribute: (k: string, v: string) => rootAttrs.set(k, v),
        removeAttribute: (k: string) => rootAttrs.delete(k),
        getAttribute: (k: string) => rootAttrs.get(k) ?? null,
      },
      querySelectorAll: vi.fn(() => []),
    });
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

    expect(isTeamEntryTransitionActive()).toBe(true);
    expect(rootAttrs.has("data-team-entry-assembling")).toBe(false);
    expect(observedPhases).toEqual(["reduced_in"]);
    expect(stateHistory.at(-1)?.snapshots).toEqual([]);
    expect(stateHistory.at(-1)?.flashActive).toBe(false);
    expect(onNavigate).not.toHaveBeenCalled();

    vi.advanceTimersByTime(100);
    expect(onNavigate).not.toHaveBeenCalled();

    vi.advanceTimersByTime(50);
    expect(onBeforeNavigate).toHaveBeenCalledTimes(1);
    expect(onNavigate).toHaveBeenCalledTimes(1);
    expect(onNavigate).toHaveBeenCalledWith("/squad");
    expect(observedPhases).not.toContain("assembling");
    expect(observedPhases).not.toContain("shooting");

    controller.notifyPathname("/squad");
    expect(observedPhases).toContain("reduced_out");

    vi.advanceTimersByTime(ENTRY_TRANSITION_TIMINGS.reducedFadeMs);
    expect(stateHistory.at(-1)?.phase).toBe("idle");
    expect(isTeamEntryTransitionActive()).toBe(false);

    controller.dispose();
  });

  it("captures full-screen controls (nav/header, hero buttons, cards) without duplicate nested wrappers and maps each deterministically onto a football panel slot", () => {
    const navHomeLink = makeMockElement({
      tagName: "A",
      text: "MeshMat",
      left: 16,
      top: 10,
      width: 120,
      height: 36,
    });
    const settingsBtn = makeMockElement({
      tagName: "BUTTON",
      text: "Settings",
      left: 1140,
      top: 10,
      width: 44,
      height: 44,
    });
    const heroBtn = makeMockElement({
      tagName: "BUTTON",
      text: "Launch Demo XI",
      left: 380,
      top: 180,
      width: 160,
      height: 44,
    });
    const heroCard = makeMockElement({
      tagName: "DIV",
      text: "Hero Photo Card",
      left: 700,
      top: 320,
      width: 460,
      height: 300,
    });
    // Nested wrapper mirroring heroCard closely (>72% area overlap) -> must be skipped as duplicate
    const duplicateWrapper = makeMockElement({
      tagName: "DIV",
      text: "Hero Photo Card Wrapper",
      left: 696,
      top: 316,
      width: 468,
      height: 308,
      childrenList: [heroCard],
    });
    const modalEnterBtn = makeMockElement({
      tagName: "BUTTON",
      text: "Enter Squad Workspace",
      left: 520,
      top: 520,
      width: 240,
      height: 44,
    });
    // Off-screen, zero-size, and hidden elements -> must be excluded
    const offscreenBtn = makeMockElement({
      tagName: "BUTTON",
      text: "Offscreen",
      left: 1500,
      top: 200,
      width: 120,
      height: 44,
    });
    const zeroSizeEl = makeMockElement({
      tagName: "DIV",
      text: "Zero",
      left: 200,
      top: 200,
      width: 0,
      height: 0,
    });
    const hiddenEl = makeMockElement({
      tagName: "BUTTON",
      text: "Hidden",
      left: 220,
      top: 220,
      width: 120,
      height: 44,
      visibility: "hidden",
    });

    setupMockDocument([
      navHomeLink,
      settingsBtn,
      heroBtn,
      duplicateWrapper,
      heroCard,
      modalEnterBtn,
      offscreenBtn,
      zeroSizeEl,
      hiddenEl,
    ]);

    const panels = generateTelstarPuzzlePanels();
    const panelIds = new Set(panels.map((p) => p.id));

    const runA = captureVisibleEntrySnapshotsWithElements(panels);
    const runB = captureVisibleEntrySnapshotsWithElements(panels);

    // Every visible outside-modal item (header link, toolbar button, hero button, hero card) + modal button is captured
    expect(runA.elements).toEqual(
      expect.arrayContaining([
        navHomeLink as unknown as HTMLElement,
        settingsBtn as unknown as HTMLElement,
        heroBtn as unknown as HTMLElement,
        heroCard as unknown as HTMLElement,
        modalEnterBtn as unknown as HTMLElement,
      ])
    );
    // Duplicate nested container and off-screen/hidden/zero-size nodes are excluded
    expect(runA.elements).not.toContain(duplicateWrapper as unknown as HTMLElement);
    expect(runA.elements).not.toContain(offscreenBtn as unknown as HTMLElement);
    expect(runA.elements).not.toContain(zeroSizeEl as unknown as HTMLElement);
    expect(runA.elements).not.toContain(hiddenEl as unknown as HTMLElement);
    expect(runA.elements.length).toBe(5);

    // Deterministic mapping onto football panels (every panel slot covered)
    expect(runA.snapshots.length).toBe(panels.length);
    for (let i = 0; i < runA.snapshots.length; i++) {
      const snap = runA.snapshots[i];
      const snapB = runB.snapshots[i];
      expect(panelIds.has(snap.panelId)).toBe(true);
      expect(snap.panelId).toBe(snapB.panelId);
      expect(snap.targetClipPath).toMatch(/^polygon\(/);
      expect(snap.startClipPath).toMatch(/^polygon\(/);
      expect(snap.targetClipPath.split(",").length).toBe(snap.isPentagon ? 5 : 6);
      expect(snap.startClipPath.split(",").length).toBe(snap.isPentagon ? 5 : 6);
      expect(Number.isFinite(snap.scaleX)).toBe(true);
      expect(Number.isFinite(snap.scaleY)).toBe(true);
    }
  });

  it("marks original elements hidden during assembly, restores them on unmount/dispose, and runs full 3-phase sequence to /squad", () => {
    const navBtn = makeMockElement({
      tagName: "A",
      text: "MeshMat",
      left: 16,
      top: 10,
      width: 110,
      height: 36,
    });
    const heroBtn = makeMockElement({
      tagName: "BUTTON",
      text: "Create Team",
      left: 420,
      top: 180,
      width: 160,
      height: 44,
    });
    const heroCard = makeMockElement({
      tagName: "DIV",
      text: "Pitch Panel",
      left: 720,
      top: 300,
      width: 240,
      height: 160,
    });
    const modalBtn = makeMockElement({
      tagName: "BUTTON",
      text: "Enter Squad Workspace",
      left: 520,
      top: 500,
      width: 220,
      height: 44,
    });

    const { documentElement } = setupMockDocument([navBtn, heroBtn, heroCard, modalBtn]);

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

    // Originals are marked hidden immediately on trigger
    expect(isTeamEntryTransitionActive()).toBe(true);
    expect(documentElement.getAttribute("data-team-entry-assembling")).toBe("true");
    expect(navBtn.getAttribute("data-team-entry-hidden")).toBe("true");
    expect(heroBtn.getAttribute("data-team-entry-hidden")).toBe("true");
    expect(heroCard.getAttribute("data-team-entry-hidden")).toBe("true");
    expect(modalBtn.getAttribute("data-team-entry-hidden")).toBe("true");

    // Double-submit attempt while active is ignored
    triggerTeamEntryFootballTransition({
      targetPath: "/squad",
      onNavigate,
      onBeforeNavigate,
    });

    expect(observed[0]?.phase).toBe("assembling");
    expect(observed[0]?.snapshots.length).toBeGreaterThanOrEqual(4);

    // Phase 2 begins at 900ms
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

    // Peak whiteout restores hidden originals and routes to /squad
    vi.advanceTimersByTime(ENTRY_TRANSITION_TIMINGS.flashLeadMs);
    expect(observed.at(-1)?.phase).toBe("navigating");
    expect(documentElement.getAttribute("data-team-entry-assembling")).toBeNull();
    expect(navBtn.getAttribute("data-team-entry-hidden")).toBeNull();
    expect(heroBtn.getAttribute("data-team-entry-hidden")).toBeNull();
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

  it("cleans up all timers and restores hidden originals on early unmount/dispose so navigation never stalls", () => {
    const heroBtn = makeMockElement({
      tagName: "BUTTON",
      text: "Create Team",
      left: 300,
      top: 180,
      width: 150,
      height: 44,
    });
    const { documentElement } = setupMockDocument([heroBtn]);

    const controller = createTeamEntryTransitionController(() => {});
    registerTeamEntryTransitionHostForTest((payload) => {
      controller.start(payload);
    });

    const onNavigate = vi.fn();
    triggerTeamEntryFootballTransition({
      targetPath: "/squad",
      onNavigate,
    });

    expect(documentElement.getAttribute("data-team-entry-assembling")).toBe("true");
    expect(heroBtn.getAttribute("data-team-entry-hidden")).toBe("true");

    // Unmount/dispose mid-assembly
    controller.dispose();
    expect(documentElement.getAttribute("data-team-entry-assembling")).toBeNull();
    expect(heroBtn.getAttribute("data-team-entry-hidden")).toBeNull();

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
