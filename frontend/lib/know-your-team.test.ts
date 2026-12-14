import { describe, expect, it } from "vitest";
import { FORMATIONS, type FormationSlot } from "@/lib/formations";
import { getFormatFormationById } from "@/lib/formats";
import { SAMPLE_NEUTRAL_XI } from "@/lib/neutral-squad";
import {
  buildKnowYourTeamLineup,
  computeCardProximityGlow,
  computeDiamondCardPose,
  getDisplaySlotLabel,
  getPositionalCardTheme,
  groupLineupIntoTacticalLines,
  sortSlotsTactically,
} from "./know-your-team";

function toFormationSlots(format: "5v5" | "7v7" | "9v9" | "11v11", formationId: string): FormationSlot[] {
  const f = getFormatFormationById(format, formationId);
  return f.slots.map((s) => ({
    id: s.id,
    label: s.label,
    role: s.role,
    x: s.x,
    y: s.y,
  }));
}

describe("Know Your Team tactical ordering", () => {
  it("orders 11v11 4-4-2 back-to-front and right-to-left (GK -> RB -> RCB -> LCB -> LB -> ... -> LST)", () => {
    const ordered = sortSlotsTactically(FORMATIONS["4-4-2"].slots);
    expect(ordered.map(getDisplaySlotLabel)).toEqual([
      "GK",
      "RB",
      "RCB",
      "LCB",
      "LB",
      "RM",
      "RCM",
      "LCM",
      "LM",
      "RST",
      "LST",
    ]);
  });

  it("orders 11v11 4-2-3-1 through defensive, pivot, AM, and striker lines right-to-left", () => {
    const ordered = sortSlotsTactically(FORMATIONS["4-2-3-1"].slots);
    expect(ordered.map(getDisplaySlotLabel)).toEqual([
      "GK",
      "RB",
      "RCB",
      "LCB",
      "LB",
      "RDM",
      "LDM",
      "RAM",
      "CAM",
      "LAM",
      "ST",
    ]);
  });

  it("orders 11v11 4-3-3 and 3-5-2 cleanly even when center backs sit slightly deeper than fullbacks", () => {
    const ordered433 = sortSlotsTactically(FORMATIONS["4-3-3"].slots);
    expect(ordered433.map(getDisplaySlotLabel)).toEqual([
      "GK",
      "RB",
      "RCB",
      "LCB",
      "LB",
      "RCM",
      "CM",
      "LCM",
      "RW",
      "ST",
      "LW",
    ]);

    const ordered352 = sortSlotsTactically(FORMATIONS["3-5-2"].slots);
    expect(ordered352.map(getDisplaySlotLabel)).toEqual([
      "GK",
      "RCB",
      "CB",
      "LCB",
      "DM",
      "RWB",
      "RCM",
      "LCM",
      "LWB",
      "RST",
      "LST",
    ]);
  });

  it("orders 5v5 formations back-to-front, right-to-left", () => {
    expect(sortSlotsTactically(toFormationSlots("5v5", "1-2-1")).map(getDisplaySlotLabel)).toEqual([
      "GK",
      "FIXO",
      "ALA R",
      "ALA L",
      "PIVO",
    ]);
    expect(sortSlotsTactically(toFormationSlots("5v5", "2-2")).map(getDisplaySlotLabel)).toEqual([
      "GK",
      "RD",
      "LD",
      "RF",
      "LF",
    ]);
    expect(sortSlotsTactically(toFormationSlots("5v5", "3-1")).map(getDisplaySlotLabel)).toEqual([
      "GK",
      "RD",
      "CD",
      "LD",
      "PIVO",
    ]);
  });

  it("orders 7v7 formations back-to-front, right-to-left", () => {
    expect(sortSlotsTactically(toFormationSlots("7v7", "2-3-1")).map(getDisplaySlotLabel)).toEqual([
      "GK",
      "RCB",
      "LCB",
      "RM",
      "CM",
      "LM",
      "ST",
    ]);
    expect(sortSlotsTactically(toFormationSlots("7v7", "3-2-1")).map(getDisplaySlotLabel)).toEqual([
      "GK",
      "RCB",
      "CB",
      "LCB",
      "RCM",
      "LCM",
      "ST",
    ]);
    expect(sortSlotsTactically(toFormationSlots("7v7", "2-1-2-1")).map(getDisplaySlotLabel)).toEqual([
      "GK",
      "RCB",
      "LCB",
      "CDM",
      "RAM",
      "LAM",
      "ST",
    ]);
  });

  it("orders 9v9 formations back-to-front, right-to-left", () => {
    expect(sortSlotsTactically(toFormationSlots("9v9", "3-2-3")).map(getDisplaySlotLabel)).toEqual([
      "GK",
      "RCB",
      "CB",
      "LCB",
      "RCM",
      "LCM",
      "RW",
      "ST",
      "LW",
    ]);
    expect(sortSlotsTactically(toFormationSlots("9v9", "3-3-2")).map(getDisplaySlotLabel)).toEqual([
      "GK",
      "RCB",
      "CB",
      "LCB",
      "RM",
      "CM",
      "LM",
      "RS",
      "LS",
    ]);
    expect(sortSlotsTactically(toFormationSlots("9v9", "2-4-2")).map(getDisplaySlotLabel)).toEqual([
      "GK",
      "RCB",
      "LCB",
      "RM",
      "RCM",
      "LCM",
      "LM",
      "RS",
      "LS",
    ]);
  });
});

describe("Know Your Team lineup builder & diamond symmetry", () => {
  it("falls back cleanly to the seeded squad when slots are partially or fully empty", () => {
    const slots = FORMATIONS["4-4-2"].slots;
    const customGk = SAMPLE_NEUTRAL_XI[0];
    const lineup = buildKnowYourTeamLineup({
      placedSlots: slots,
      pitchAssignments: { gk: customGk },
      matchFormat: "11v11",
      availabilityMap: { [customGk.id]: "playing" },
    });

    expect(lineup).toHaveLength(11);
    expect(lineup[0].displaySlotLabel).toBe("GK");
    expect(lineup[0].player.id).toBe(customGk.id);
    expect(lineup[0].readiness).toBe("Playing");

    // All fallback players should be unique
    const uniqueIds = new Set(lineup.map((e) => e.player.id));
    expect(uniqueIds.size).toBe(11);

    // Every entry exposes the 6 core attributes
    for (const entry of lineup) {
      expect(entry.coreAttributes.map((a) => a.label)).toEqual([
        "Pace",
        "Shooting",
        "Passing",
        "Dribbling",
        "Defending",
        "Physicality",
      ]);
    }
  });

  it("computes the cascading diamond stack pose with upward-peeking trailing cards", () => {
    const hero = computeDiamondCardPose(0, 0, 11);
    expect(hero).toEqual({
      offset: 0,
      translateX: 0,
      translateY: 26,
      rotateZ: 0,
      scale: 1,
      opacity: 1,
      zIndex: 40,
      isVisible: true,
    });

    // Trailing cards 1..6 fan upward behind the hero card with decreasing zIndex, scale, and opacity
    let prevY = hero.translateY;
    let prevZ = hero.zIndex;
    for (let idx = 1; idx <= 6; idx++) {
      const pose = computeDiamondCardPose(idx, 0, 11);
      expect(pose.offset).toBe(idx);
      expect(pose.isVisible).toBe(true);
      expect(pose.translateY).toBeLessThan(prevY);
      expect(pose.zIndex).toBeLessThan(prevZ);
      expect(pose.translateX).toBeLessThan(0);
      expect(pose.rotateZ).toBeLessThan(0);
      prevY = pose.translateY;
      prevZ = pose.zIndex;
    }

    // Cards beyond the 6 visible trailing cards are hidden
    for (let idx = 7; idx < 11; idx++) {
      const hidden = computeDiamondCardPose(idx, 0, 11);
      expect(hidden.isVisible).toBe(false);
      expect(hidden.opacity).toBe(0);
    }

    // Wraps cyclically when activeIndex advances near the end of the lineup
    const wrappedNext = computeDiamondCardPose(0, 10, 11);
    expect(wrappedNext.offset).toBe(1);
    expect(wrappedNext.isVisible).toBe(true);
    expect(wrappedNext.zIndex).toBe(39);
  });

  it("provides distinct high-contrast positional themes across GK, DEF, MID, and FWD", () => {
    const gk = getPositionalCardTheme("gk");
    const def = getPositionalCardTheme("RCB");
    const mid = getPositionalCardTheme("CM");
    const fwd = getPositionalCardTheme("ST");

    expect(gk.surface).toContain("#b45309");
    expect(def.surface).toContain("#0369a1");
    expect(mid.surface).toContain("#047857");
    expect(fwd.surface).toContain("#be123c");

    const themes = [gk, def, mid, fwd];
    expect(new Set(themes.map((t) => t.surface)).size).toBe(4);
    expect(new Set(themes.map((t) => t.accentGlow)).size).toBe(4);
  });
});

describe("Know Your Team tactical line grouping & cursor proximity glow", () => {
  it("returns an empty array when given an empty lineup", () => {
    expect(groupLineupIntoTacticalLines([])).toEqual([]);
  });

  it("groups 4-3-3, 4-4-2, and 5-2-3 into 4 tactical slides (GK -> DEF -> MID -> ATT)", () => {
    for (const formationId of ["4-3-3", "4-4-2", "5-2-3"] as const) {
      const lineup = buildKnowYourTeamLineup({
        placedSlots: FORMATIONS[formationId].slots,
        pitchAssignments: {},
        matchFormat: "11v11",
      });
      const lines = groupLineupIntoTacticalLines(lineup);
      expect(lines).toHaveLength(4);
      expect(lines.map((l) => l.title)).toEqual([
        "Goalkeeper",
        "Defenders",
        "Midfielders",
        "Attackers",
      ]);
      expect(lines.reduce((sum, l) => sum + l.entries.length, 0)).toBe(11);
    }

    const lines433 = groupLineupIntoTacticalLines(
      buildKnowYourTeamLineup({
        placedSlots: FORMATIONS["4-3-3"].slots,
        pitchAssignments: {},
        matchFormat: "11v11",
      })
    );
    expect(lines433.map((l) => l.shortLabel)).toEqual([
      "GK (1)",
      "DEF (4)",
      "MID (3)",
      "ATT (3)",
    ]);
    expect(lines433[1].entries.map((e) => e.displaySlotLabel)).toEqual([
      "RB",
      "RCB",
      "LCB",
      "LB",
    ]);
    expect(lines433[3].entries.map((e) => e.displaySlotLabel)).toEqual([
      "RW",
      "ST",
      "LW",
    ]);

    const lines523 = groupLineupIntoTacticalLines(
      buildKnowYourTeamLineup({
        placedSlots: FORMATIONS["5-2-3"].slots,
        pitchAssignments: {},
        matchFormat: "11v11",
      })
    );
    expect(lines523.map((l) => l.shortLabel)).toEqual([
      "GK (1)",
      "DEF (5)",
      "MID (2)",
      "ATT (3)",
    ]);
  });

  it("groups 4-2-3-1, 4-2-2-2, 3-4-2-1, and 4-3-1-2 into 5 tactical slides", () => {
    const fourThreeOneTwoSlots: FormationSlot[] = [
      { id: "gk", label: "GK", role: "Goalkeeper", x: 12, y: 50 },
      { id: "lb", label: "LB", role: "Left Back", x: 28, y: 16 },
      { id: "lcb", label: "CB", role: "Left Centre Back", x: 28, y: 38 },
      { id: "rcb", label: "CB", role: "Right Centre Back", x: 28, y: 62 },
      { id: "rb", label: "RB", role: "Right Back", x: 28, y: 84 },
      { id: "lcm", label: "CM", role: "Left Central Mid", x: 48, y: 28 },
      { id: "cm", label: "CM", role: "Central Midfielder", x: 46, y: 50 },
      { id: "rcm", label: "CM", role: "Right Central Mid", x: 48, y: 72 },
      { id: "cam", label: "CAM", role: "Number 10", x: 66, y: 50 },
      { id: "lst", label: "ST", role: "Left Striker", x: 82, y: 38 },
      { id: "rst", label: "ST", role: "Right Striker", x: 82, y: 62 },
    ];

    const scenarios: Array<{ slots: FormationSlot[]; expectedTitles: string[]; expectedShorts: string[] }> = [
      {
        slots: FORMATIONS["4-2-3-1"].slots,
        expectedTitles: [
          "Goalkeeper",
          "Defenders",
          "Defensive Midfield",
          "Attacking Midfield",
          "Striker",
        ],
        expectedShorts: ["GK (1)", "DEF (4)", "DM (2)", "AM (3)", "ATT (1)"],
      },
      {
        slots: FORMATIONS["4-2-2-2"].slots,
        expectedTitles: [
          "Goalkeeper",
          "Defenders",
          "Defensive Midfield",
          "Attacking Midfield",
          "Attackers",
        ],
        expectedShorts: ["GK (1)", "DEF (4)", "DM (2)", "AM (2)", "ATT (2)"],
      },
      {
        slots: FORMATIONS["3-4-2-1"].slots,
        expectedTitles: [
          "Goalkeeper",
          "Defenders",
          "Defensive Midfield",
          "Attacking Midfield",
          "Striker",
        ],
        expectedShorts: ["GK (1)", "DEF (3)", "DM (4)", "AM (2)", "ATT (1)"],
      },
      {
        slots: fourThreeOneTwoSlots,
        expectedTitles: [
          "Goalkeeper",
          "Defenders",
          "Defensive Midfield",
          "Attacking Midfield",
          "Attackers",
        ],
        expectedShorts: ["GK (1)", "DEF (4)", "DM (3)", "AM (1)", "ATT (2)"],
      },
    ];

    for (const s of scenarios) {
      const lineup = buildKnowYourTeamLineup({
        placedSlots: s.slots,
        pitchAssignments: {},
        matchFormat: "11v11",
      });
      const lines = groupLineupIntoTacticalLines(lineup);
      expect(lines).toHaveLength(5);
      expect(lines.map((l) => l.title)).toEqual(s.expectedTitles);
      expect(lines.map((l) => l.shortLabel)).toEqual(s.expectedShorts);
      expect(lines.reduce((sum, l) => sum + l.entries.length, 0)).toBe(11);
    }
  });

  it("groups 5v5, 7v7, and 9v9 formations cleanly without dropping players", () => {
    const lines5v5 = groupLineupIntoTacticalLines(
      buildKnowYourTeamLineup({
        placedSlots: toFormationSlots("5v5", "1-2-1"),
        pitchAssignments: {},
        matchFormat: "5v5",
      })
    );
    expect(lines5v5.map((l) => l.shortLabel)).toEqual([
      "GK (1)",
      "DEF (1)",
      "MID (2)",
      "ATT (1)",
    ]);

    const lines7v7 = groupLineupIntoTacticalLines(
      buildKnowYourTeamLineup({
        placedSlots: toFormationSlots("7v7", "2-1-2-1"),
        pitchAssignments: {},
        matchFormat: "7v7",
      })
    );
    expect(lines7v7.map((l) => l.shortLabel)).toEqual([
      "GK (1)",
      "DEF (2)",
      "DM (1)",
      "AM (2)",
      "ATT (1)",
    ]);

    const lines9v9 = groupLineupIntoTacticalLines(
      buildKnowYourTeamLineup({
        placedSlots: toFormationSlots("9v9", "3-2-3"),
        pitchAssignments: {},
        matchFormat: "9v9",
      })
    );
    expect(lines9v9.map((l) => l.shortLabel)).toEqual([
      "GK (1)",
      "DEF (3)",
      "MID (2)",
      "ATT (3)",
    ]);
  });

  it("computes cursor proximity glow intensity and local coordinates around a card", () => {
    const cardRect = { left: 100, top: 100, width: 280, height: 396 };

    const inside = computeCardProximityGlow(240, 250, cardRect, 260);
    expect(inside).toEqual({ localX: 140, localY: 150, intensity: 1 });

    const nearEdge = computeCardProximityGlow(100 - 130, 250, cardRect, 260);
    expect(nearEdge.localX).toBe(-130);
    expect(nearEdge.localY).toBe(150);
    expect(nearEdge.intensity).toBe(0.5);

    const farAway = computeCardProximityGlow(800, 800, cardRect, 260);
    expect(farAway.intensity).toBe(0);
  });
});
