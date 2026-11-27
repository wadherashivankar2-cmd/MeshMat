import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  ATTRIBUTE_KEYS,
  CONFIG_VERSION,
  ENGINE_CONFIG,
  NATURAL_ZONES,
  PLAYSTYLES,
  POSITION_CODES,
  ROLES,
  createSeededRng,
  deriveAttributes,
  effectiveAttributes,
  overallRating,
  getPositionBaseline,
  normalizePosition,
  normalizeRole,
  zoneFit,
  type EnginePlayer,
} from "./index";

const FC_PARAMS = { numRuns: 500, seed: 20261127 } as const;

const ALL_ROLES = Object.keys(ENGINE_CONFIG.roles);
const ALL_STRENGTHS = Object.keys(ENGINE_CONFIG.strengths);
const ALL_WEAKNESSES = Object.keys(ENGINE_CONFIG.weaknesses);

const arbPlayer = fc.record({
  id: fc.string({ minLength: 1, maxLength: 12 }),
  name: fc.string({ minLength: 1, maxLength: 20 }),
  position: fc.constantFrom(...POSITION_CODES),
  canAlsoPlay: fc.subarray([...POSITION_CODES], { minLength: 0, maxLength: 3 }),
  role: fc.constantFrom(...ALL_ROLES),
  strengths: fc.subarray(ALL_STRENGTHS, { minLength: 0, maxLength: 5 }),
  weaknesses: fc.subarray(ALL_WEAKNESSES, { minLength: 0, maxLength: 5 }),
  preferredFoot: fc.constantFrom("Right", "Left", "Both") as fc.Arbitrary<
    "Right" | "Left" | "Both"
  >,
});

describe("Rating Engine Foundation (D1a)", () => {
  it("exports valid config version, >= 18 roles, 25 attributes, and deterministic RNG", () => {
    expect(CONFIG_VERSION).toBe(ENGINE_CONFIG.version);
    expect(Object.keys(ROLES).length).toBeGreaterThanOrEqual(18);
    expect(ATTRIBUTE_KEYS.length).toBe(25);

    const r1 = createSeededRng(42);
    const r2 = createSeededRng(42);
    expect([r1(), r1(), r1()]).toEqual([r2(), r2(), r2()]);
  });

  it("property: a strength never lowers any attribute and a weakness never raises one, all stay in 1-99", () => {
    fc.assert(
      fc.property(
        arbPlayer,
        fc.constantFrom(...ALL_STRENGTHS),
        fc.constantFrom(...ALL_WEAKNESSES),
        (player, extraStrength, extraWeakness) => {
          const baseRes = deriveAttributes(player);
          const withStrength = deriveAttributes({
            ...player,
            strengths: [...player.strengths, extraStrength],
          });
          const withWeakness = deriveAttributes({
            ...player,
            weaknesses: [...player.weaknesses, extraWeakness],
          });

          for (const key of ATTRIBUTE_KEYS) {
            expect(baseRes.value.attributes[key]).toBeGreaterThanOrEqual(
              ENGINE_CONFIG.attributes.min
            );
            expect(baseRes.value.attributes[key]).toBeLessThanOrEqual(
              ENGINE_CONFIG.attributes.max
            );
            expect(withStrength.value.attributes[key]).toBeGreaterThanOrEqual(
              baseRes.value.attributes[key]
            );
            expect(withWeakness.value.attributes[key]).toBeLessThanOrEqual(
              baseRes.value.attributes[key]
            );
          }
        }
      ),
      FC_PARAMS
    );
  });

  it("LB with canAlsoPlay LW has identical effective attributes in LB and LW zones; CB in opp box has bounded penalty", () => {
    const lbPlayer: EnginePlayer = {
      id: "p_lb",
      name: "Versatile Left Back",
      position: "LB",
      canAlsoPlay: ["LW"],
      role: "Box-to-Box Engine",
      strengths: ["Overlapping", "Stamina"],
      weaknesses: ["Aerial Duels"],
      preferredFoot: "Left",
    };

    const lbZone = NATURAL_ZONES.LB[0];
    const lwZone = NATURAL_ZONES.LW[0];

    const effLb = effectiveAttributes(lbPlayer, lbZone);
    const effLw = effectiveAttributes(lbPlayer, lwZone);

    expect(effLb.value.penalty).toBe(0);
    expect(effLw.value.penalty).toBe(0);
    expect(effLb.value.attributes).toEqual(effLw.value.attributes);

    const cbPlayer: EnginePlayer = {
      id: "p_cb",
      name: "Center Back",
      position: "CB",
      canAlsoPlay: [],
      role: "Ball-Playing CB",
      strengths: ["1v1 Defending"],
      weaknesses: [],
      preferredFoot: "Right",
    };

    const oppBox = { col: 5, row: 2 };
    const baseCb = deriveAttributes(cbPlayer);
    const cbInBox = effectiveAttributes(cbPlayer, oppBox);

    expect(cbInBox.value.penalty).toBeGreaterThan(0);
    expect(cbInBox.value.penalty).toBeLessThanOrEqual(
      ENGINE_CONFIG.positionFit.penaltyCap
    );
    expect(cbInBox.value.attributes.finishing).toBeLessThan(
      baseCb.value.attributes.finishing
    );
    expect(cbInBox.value.attributes.dribbling).toBeLessThan(
      baseCb.value.attributes.dribbling
    );
    expect(cbInBox.value.attributes.firstTouch).toBeLessThan(
      baseCb.value.attributes.firstTouch
    );
    expect(cbInBox.value.attributes.tackling).toBe(
      baseCb.value.attributes.tackling
    );
  });

  it("maps every single Part 0 role, strength, weakness, position, playstyle, and manager without warnings", () => {
    const part0Roles = [
      "None",
      "Playmaker",
      "Ball Winner",
      "Speedster",
      "Aerial Threat",
      "Shot Stopper",
      "Press Resistant",
      "Clinical Finisher",
      "Box-to-Box Engine",
      "Deep-Lying Playmaker",
      "Target Man",
      "Sweeper Keeper",
      "Poacher",
      "Inverted Winger",
      "Inverted Fullback",
      "Ball-Playing CB",
      "Two-Footed Maestro",
      "Pressing Engine",
      "Anchor",
    ];
    for (const r of part0Roles) {
      const res = normalizeRole(r);
      expect(res.warnings).toEqual([]);
    }

    const part0Strengths = [
      "1v1 Defending",
      "Acceleration",
      "Aerial",
      "Aerial Dominance",
      "Aerial Duels",
      "Aerial Threat",
      "Anticipation",
      "Clean Passing",
      "Clinical Finishing",
      "Close Control",
      "Commanding Box",
      "Composure",
      "Counter-Pressing",
      "Crossing",
      "Deep Vision",
      "Defensive Work Rate",
      "Direct Dribbling",
      "Dribbling",
      "Experience",
      "Finishing",
      "Half-Space Cuts",
      "Hold-Up Play",
      "Near-Post Movement",
      "Overlapping",
      "Pace",
      "Passing Range",
      "Physical Dominance",
      "Physicality",
      "Positioning",
      "Press Resistance",
      "Reflexes",
      "Relentless Work Rate",
      "Shot Stopping",
      "Stamina",
      "Sweeping",
      "Tactical Discipline",
      "Tempo Control",
      "Through Balls",
      "Two-Footed Mastery",
      "Vision",
      "Work Rate",
    ];
    for (const s of part0Strengths) {
      expect(ENGINE_CONFIG.strengths[s]).toBeDefined();
    }

    const part0Weaknesses = [
      "Aerial Duels",
      "Agility",
      "Burst Acceleration",
      "Composure",
      "Direct Aerial",
      "Discipline",
      "Explosive Speed",
      "Finishing",
      "First Touch",
      "Hold-Up Play",
      "Long-Distance Shots",
      "Pace",
      "Passing Range",
      "Physical Strength",
      "Recovery Pace",
      "Sprint Speed",
      "Stamina",
      "Tracking Back",
      "Weak Foot",
    ];
    for (const w of part0Weaknesses) {
      expect(ENGINE_CONFIG.weaknesses[w]).toBeDefined();
    }

    const part0Positions = [
      "GK",
      "CB",
      "LCB",
      "RCB",
      "LB",
      "RB",
      "LWB",
      "RWB",
      "DM",
      "CDM",
      "LDM",
      "RDM",
      "CM",
      "LCM",
      "RCM",
      "LM",
      "RM",
      "AM",
      "CAM",
      "LAM",
      "RAM",
      "LW",
      "LF",
      "RW",
      "RF",
      "SS",
      "CF",
      "ST",
    ];
    for (const pos of part0Positions) {
      const res = normalizePosition(pos);
      expect(res.warnings).toEqual([]);
    }

    for (const ps of PLAYSTYLES) {
      expect(ENGINE_CONFIG.playstyles[ps]).toBeDefined();
    }

    const part0Managers = [
      "Brian Clough",
      "Pep Guardiola",
      "José Mourinho",
      "Ralf Rangnick",
    ];
    for (const mgr of part0Managers) {
      expect(ENGINE_CONFIG.managers[mgr]).toBeDefined();
    }
  });

  it("enforces the +/-25 stacking cap even with 10 strengths at once", () => {
    const tenStrengths = [
      "Pace",
      "Acceleration",
      "Passing Range",
      "Clean Passing",
      "Tempo Control",
      "Vision",
      "Deep Vision",
      "Through Balls",
      "Press Resistance",
      "Composure",
    ];
    const base = getPositionBaseline("CM").attributes;
    const boosted = deriveAttributes({
      id: "p_cap",
      name: "Stacked Player",
      position: "CM",
      canAlsoPlay: [],
      role: "Playmaker",
      strengths: tenStrengths,
      weaknesses: [],
      preferredFoot: "Right",
    });

    expect(boosted.warnings).toEqual([]);
    for (const key of ATTRIBUTE_KEYS) {
      expect(boosted.value.attributes[key] - base[key]).toBeLessThanOrEqual(
        ENGINE_CONFIG.attributes.deltaCap
      );
    }
  });

  it("never throws on bad input (undefined role, empty arrays, NaN attribute, null player)", () => {
    const badPlayer = {
      id: "bad",
      name: "Bad Input",
      position: "CM",
      canAlsoPlay: [],
      role: undefined,
      strengths: [],
      weaknesses: [],
      preferredFoot: "Right",
      explicitAttributes: {
        passing: Number.NaN,
        vision: 150,
      },
    };

    const derived = deriveAttributes(badPlayer);
    expect(derived.warnings.length).toBeGreaterThan(0);
    expect(derived.value.attributes.passing).toBeGreaterThanOrEqual(1);
    expect(derived.value.attributes.passing).toBeLessThanOrEqual(99);

    const nullDerived = deriveAttributes(null);
    expect(nullDerived.warnings.length).toBeGreaterThan(0);

    const badFit = zoneFit(undefined, { col: 99, row: -5 });
    expect(badFit.warnings.length).toBeGreaterThan(0);
    expect(badFit.penalty).toBeGreaterThanOrEqual(0);

    const badEff = effectiveAttributes(badPlayer, null);
    expect(badEff.warnings.length).toBeGreaterThan(0);
  });

  it("overallRating: 0-99 weighted mean, strength never lowers it, weakness never raises it, out-of-position penalizes", () => {
    const base: EnginePlayer = {
      id: "ovr_1",
      name: "Test CM",
      position: "CM",
      canAlsoPlay: ["DM"],
      role: "Playmaker",
      strengths: [],
      weaknesses: [],
      preferredFoot: "Right",
    };

    const rBase = overallRating(base, "CM").value;
    expect(rBase).toBeGreaterThanOrEqual(0);
    expect(rBase).toBeLessThanOrEqual(99);

    for (const s of Object.keys(ENGINE_CONFIG.strengths)) {
      const rWithS = overallRating({ ...base, strengths: [s] }, "CM").value;
      expect(rWithS).toBeGreaterThanOrEqual(rBase);
    }

    for (const w of Object.keys(ENGINE_CONFIG.weaknesses)) {
      const rWithW = overallRating({ ...base, weaknesses: [w] }, "CM").value;
      expect(rWithW).toBeLessThanOrEqual(rBase);
    }

    const rGkSlot = overallRating(base, "GK").value;
    expect(rGkSlot).toBeLessThan(rBase);
  });
});
