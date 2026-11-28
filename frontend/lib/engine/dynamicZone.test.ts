import { describe, expect, it } from "vitest";
import { ATTRIBUTE_KEYS, POSITION_CODES, type EnginePlayer } from "./types";
import type { PitchPlayer } from "./actions";
import { ENGINE_CONFIG, createSeededRng } from "./config";
import { effectiveAttributes } from "./effective";
import { evaluatePass, evaluateShot } from "./probability";
import { buildOpponentEnginePlayer } from "./adapter";
import { relevantAttributesForZone, NATURAL_ZONES, buildZone } from "./positions";
import { computeDynamicZone, dynamicFit, coordsToGridZone } from "./dynamicZone";
import { en } from "../locales/en";

function makePlayer(overrides: Partial<EnginePlayer> = {}): EnginePlayer {
  return {
    id: "p1",
    name: "Test Player",
    position: "CB",
    canAlsoPlay: [],
    role: "None",
    strengths: [],
    weaknesses: [],
    preferredFoot: "Right",
    ...overrides,
  };
}

describe("D6d Dynamic Home Zones", () => {
  it("(1) a CB with the ball in the opposition half has an anchor further upfield than in his own half", () => {
    const cb = makePlayer({ id: "cb1", position: "CB" });
    const slot = { x: 26, y: 34, position: "CB" };

    const ownHalf = computeDynamicZone(cb, slot, {
      ball: { x: 22, y: 34 },
      phase: "out_of_possession",
      ownLineHeight: 0.22,
      oppLineHeight: 0.65,
    });
    const oppHalf = computeDynamicZone(cb, slot, {
      ball: { x: 82, y: 34 },
      phase: "in_possession",
      ownLineHeight: 0.45,
      oppLineHeight: 0.28,
    });

    expect(oppHalf.anchor.x).toBeGreaterThan(ownHalf.anchor.x);
    expect(ownHalf.anchor.x).toBeLessThan(26);
    expect(oppHalf.anchor.x).toBeLessThanOrEqual(ENGINE_CONFIG.pitch.lengthM * 0.5);

    // Same phase, varying only ball half also shifts CB upfield
    const samePhaseOwn = computeDynamicZone(cb, slot, {
      ball: { x: 20, y: 34 },
      phase: "in_possession",
    });
    const samePhaseOpp = computeDynamicZone(cb, slot, {
      ball: { x: 85, y: 34 },
      phase: "in_possession",
    });
    expect(samePhaseOpp.anchor.x).toBeGreaterThan(samePhaseOwn.anchor.x);
  });

  it("(2) the radius is wider when opposition players are near the own goal than when they are not", () => {
    const cb = makePlayer({ id: "cb1", position: "CB" });
    const slot = { x: 24, y: 34, position: "CB" };

    const oppNearOwnGoal = computeDynamicZone(cb, slot, {
      ball: { x: 16, y: 34 },
      phase: "out_of_possession",
      oppPlayers: [
        { x: 14, y: 28, position: "ST" },
        { x: 18, y: 40, position: "LW" },
        { x: 20, y: 20, position: "RW" },
      ],
    });
    const oppFarFromOwnGoal = computeDynamicZone(cb, slot, {
      ball: { x: 16, y: 34 },
      phase: "out_of_possession",
      oppPlayers: [
        { x: 75, y: 28, position: "ST" },
        { x: 80, y: 40, position: "LW" },
        { x: 85, y: 20, position: "RW" },
      ],
    });

    expect(oppNearOwnGoal.radiusM).toBeGreaterThan(oppFarFromOwnGoal.radiusM);
    expect(oppNearOwnGoal.radiusM).toBeLessThanOrEqual(ENGINE_CONFIG.dynamicZone.maxRadiusM);
    expect(oppFarFromOwnGoal.radiusM).toBeGreaterThanOrEqual(ENGINE_CONFIG.dynamicZone.minRadiusM);
  });

  it("(3) a CB deep in the opposition box gets a negative delta and a winger there gets none or a positive one", () => {
    const cb = makePlayer({ id: "cb1", position: "CB" });
    const winger = makePlayer({ id: "lw1", position: "LW" });
    const deepOppBoxPos = { x: 96, y: 12 };

    const ctx = {
      ball: { x: 94, y: 16 },
      phase: "in_possession" as const,
      ownLineHeight: 0.48,
      oppLineHeight: 0.25,
    };

    const cbFit = dynamicFit(cb, deepOppBoxPos, {
      ...ctx,
      slotAnchor: { x: 26, y: 34, position: "CB" },
    });
    const wingerFit = dynamicFit(winger, deepOppBoxPos, {
      ...ctx,
      slotAnchor: { x: 78, y: 12, position: "LW" },
    });

    expect(cbFit.delta).toBeLessThan(0);
    expect(cbFit.delta).toBeGreaterThanOrEqual(-ENGINE_CONFIG.dynamicZone.deltaCap);
    expect(wingerFit.delta).toBeGreaterThanOrEqual(0);
    expect(wingerFit.delta).toBeLessThanOrEqual(ENGINE_CONFIG.dynamicZone.deltaCap);

    // Only position-relevant attributes change when applying effectiveAttributes
    const gridZ = coordsToGridZone(deepOppBoxPos.x, deepOppBoxPos.y);
    const relevant = new Set(relevantAttributesForZone(gridZ));
    const staticEff = effectiveAttributes(cb, gridZ).value.attributes;
    const dynEff = effectiveAttributes(cb, gridZ, {
      playerPos: deepOppBoxPos,
      context: { ...ctx, slotAnchor: { x: 26, y: 34, position: "CB" } },
    }).value.attributes;

    for (const key of ATTRIBUTE_KEYS) {
      if (!relevant.has(key)) {
        expect(dynEff[key]).toBe(staticEff[key]);
      }
    }
  });

  it("(4) a LB with canAlsoPlay LW standing at the LW slot gets zero negative delta, and without gets negative delta", () => {
    const lwNat = NATURAL_ZONES.LW[0];
    const lwZone = buildZone(lwNat.col, lwNat.row);
    const lwPos = {
      x: (lwZone.xMinM + lwZone.xMaxM) / 2,
      y: (lwZone.yMinM + lwZone.yMaxM) / 2,
    };

    const lbVersatile = makePlayer({ id: "lb_v", position: "LB", canAlsoPlay: ["LW"] });
    const lbStrict = makePlayer({ id: "lb_s", position: "LB", canAlsoPlay: [] });

    const ctx = {
      ball: { x: 78, y: 12 },
      phase: "in_possession" as const,
      slotAnchor: { x: 29, y: 11, position: "LB" },
    };

    const fitVersatile = dynamicFit(lbVersatile, lwPos, ctx);
    const fitStrict = dynamicFit(lbStrict, lwPos, ctx);

    expect(fitVersatile.canAlsoPlayExempt).toBe(true);
    expect(fitVersatile.delta).toBeGreaterThanOrEqual(0);
    expect(fitStrict.canAlsoPlayExempt).toBe(false);
    expect(fitStrict.delta).toBeLessThan(0);
  });

  it("(5) no ball or no phase in context gives zero delta everywhere", () => {
    const players = [
      makePlayer({ id: "cb", position: "CB" }),
      makePlayer({ id: "cm", position: "CM" }),
      makePlayer({ id: "st", position: "ST" }),
    ];
    const positions = [
      { x: 10, y: 34 },
      { x: 52.5, y: 34 },
      { x: 96, y: 10 },
    ];

    for (const p of players) {
      for (const pos of positions) {
        expect(dynamicFit(p, pos, null).delta).toBe(0);
        expect(dynamicFit(p, pos, { phase: "in_possession" }).delta).toBe(0);
        expect(dynamicFit(p, pos, { ball: null, phase: "in_possession" }).delta).toBe(0);
        expect(dynamicFit(p, pos, { ball: { x: 50, y: 34 } }).delta).toBe(0);
        expect(dynamicFit(p, pos, { ball: { x: 50, y: 34 }, phase: null }).delta).toBe(0);
      }
    }
  });

  it("(6) caps hold at +/-6 attribute points and <= 3 pp on passes and shots over seeded random inputs", () => {
    const rng = createSeededRng(20261128);
    const gk: PitchPlayer = {
      player: buildOpponentEnginePlayer({ id: "opp_gk", number: 1, position: "GK" }, "Strong").value,
      x: 103.5,
      y: 34,
    };
    const oppCb: PitchPlayer = {
      player: buildOpponentEnginePlayer({ id: "opp_cb", number: 4, position: "CB" }, "Strong").value,
      x: 78,
      y: 34,
    };

    let maxAbsDelta = 0;
    let maxPassPpDiff = 0;
    let maxShotPpDiff = 0;

    for (let i = 0; i < 300; i++) {
      const pos1 = POSITION_CODES[Math.floor(rng() * POSITION_CODES.length)];
      const pos2 = POSITION_CODES[Math.floor(rng() * POSITION_CODES.length)];
      const passer: PitchPlayer = {
        player: makePlayer({
          id: `p_${i}`,
          position: pos1,
          canAlsoPlay: rng() < 0.25 ? [POSITION_CODES[Math.floor(rng() * POSITION_CODES.length)]] : [],
        }),
        x: rng() * 105,
        y: rng() * 68,
      };
      const receiver: PitchPlayer = {
        player: makePlayer({
          id: `r_${i}`,
          position: pos2,
          canAlsoPlay: rng() < 0.25 ? [POSITION_CODES[Math.floor(rng() * POSITION_CODES.length)]] : [],
        }),
        x: rng() * 105,
        y: rng() * 68,
      };

      const dynCtx = {
        ball: { x: passer.x, y: passer.y },
        phase: rng() < 0.5 ? ("in_possession" as const) : ("out_of_possession" as const),
        ownLineHeight: rng(),
        oppLineHeight: rng(),
      };

      const fit = dynamicFit(passer.player, { x: passer.x, y: passer.y }, dynCtx);
      maxAbsDelta = Math.max(maxAbsDelta, Math.abs(fit.delta));
      expect(fit.delta).toBeGreaterThanOrEqual(-6);
      expect(fit.delta).toBeLessThanOrEqual(6);

      const passType = (["pass", "throughBall", "longBall", "cross"] as const)[
        Math.floor(rng() * 4)
      ];
      const staticPass = evaluatePass(passer, receiver, [oppCb], { passType }).value;
      const dynPass = evaluatePass(passer, receiver, [oppCb], {
        passType,
        dynamicZone: dynCtx,
      }).value;
      const passDiffPp = Math.abs(dynPass.successProbability - staticPass.successProbability) * 100;
      maxPassPpDiff = Math.max(maxPassPpDiff, passDiffPp);
      expect(passDiffPp).toBeLessThanOrEqual(3);

      const staticShot = evaluateShot(passer, gk, [oppCb]).value;
      const dynShot = evaluateShot(passer, gk, [oppCb], {
        dynamicZone: dynCtx,
      }).value;
      const shotDiffPp = Math.abs(dynShot.successProbability - staticShot.successProbability) * 100;
      maxShotPpDiff = Math.max(maxShotPpDiff, shotDiffPp);
      expect(shotDiffPp).toBeLessThanOrEqual(3);
    }

    expect(maxAbsDelta).toBeGreaterThan(0);
    expect(maxPassPpDiff).toBeGreaterThan(0);
    expect(maxShotPpDiff).toBeGreaterThan(0);
    expect(maxPassPpDiff).toBeLessThanOrEqual(3);
    expect(maxShotPpDiff).toBeLessThanOrEqual(3);
  });

  it("(7) monotonic: moving the player toward the anchor never makes the delta worse", () => {
    const rng = createSeededRng(777);
    for (let i = 0; i < 200; i++) {
      const pos = POSITION_CODES[Math.floor(rng() * POSITION_CODES.length)];
      const player = makePlayer({ id: `m_${i}`, position: pos, canAlsoPlay: [] });
      const slotAnchor = { x: 10 + rng() * 85, y: 8 + rng() * 52, position: pos };
      const ctx = {
        ball: { x: rng() * 105, y: rng() * 68 },
        phase: rng() < 0.5 ? ("in_possession" as const) : ("out_of_possession" as const),
        ownLineHeight: rng(),
        oppLineHeight: rng(),
        slotAnchor,
      };
      const bounds = computeDynamicZone(player, slotAnchor, ctx);
      const startX = rng() * 105;
      const startY = rng() * 68;

      let prevDelta = -Infinity;
      for (const t of [0, 0.25, 0.5, 0.75, 1.0]) {
        const px = startX + (bounds.anchor.x - startX) * t;
        const py = startY + (bounds.anchor.y - startY) * t;
        const fit = dynamicFit(player, { x: px, y: py }, ctx);
        expect(fit.delta).toBeGreaterThanOrEqual(prevDelta - 1e-9);
        prevDelta = fit.delta;
      }
    }
  });

  it("(8) determinism: identical inputs produce bitwise identical zone bounds, fit deltas, and reasons", () => {
    const cb = makePlayer({ id: "det_cb", position: "CB" });
    const target = makePlayer({ id: "det_am", position: "AM" });
    const ctx = {
      ball: { x: 92, y: 34 },
      phase: "in_possession" as const,
      ownLineHeight: 0.45,
      oppLineHeight: 0.3,
    };

    const z1 = computeDynamicZone(cb, { x: 26, y: 34 }, ctx);
    const z2 = computeDynamicZone(cb, { x: 26, y: 34 }, ctx);
    expect(z1).toEqual(z2);

    const f1 = dynamicFit(cb, { x: 92, y: 34 }, ctx);
    const f2 = dynamicFit(cb, { x: 92, y: 34 }, ctx);
    expect(f1).toEqual(f2);

    const passer: PitchPlayer = { player: cb, x: 92, y: 34 };
    const recv: PitchPlayer = { player: target, x: 82, y: 34 };
    const p1 = evaluatePass(passer, recv, [], { passType: "pass", dynamicZone: ctx });
    const p2 = evaluatePass(passer, recv, [], { passType: "pass", dynamicZone: ctx });
    expect(p1).toEqual(p2);

    // zoneFit reason appears in top-3 when significant and has an en i18n key
    const zoneReason = p1.value.reasons.find((r) => r.key === "engine.reason.zoneFit");
    expect(zoneReason).toBeDefined();
    expect(zoneReason!.signedImpact).toBeLessThan(0);
    expect(en["engine.reason.zoneFit"]).toBeDefined();
  });
});
