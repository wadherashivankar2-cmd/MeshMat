import { describe, expect, it } from "vitest";
import { FORMATIONS, type FormationSlot } from "@/lib/formations";
import { getFormatFormationById } from "@/lib/formats";
import { SAMPLE_NEUTRAL_XI } from "@/lib/neutral-squad";
import {
  buildKnowYourTeamLineup,
  computeDiamondCardPose,
  getDisplaySlotLabel,
  getPositionalCardTheme,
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
