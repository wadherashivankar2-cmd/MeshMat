import { describe, expect, it } from "vitest";
import { FORMATIONS, type FormationSlot } from "@/lib/formations";
import { getFormatFormationById } from "@/lib/formats";
import { SAMPLE_NEUTRAL_XI } from "@/lib/neutral-squad";
import {
  buildKnowYourTeamLineup,
  computeDiamondCardPose,
  getDisplaySlotLabel,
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

  it("maintains exact horizontal symmetry around the center axis on the 3D diamond ring", () => {
    const hero = computeDiamondCardPose(0, 11, 1366);
    expect(hero).toEqual({
      translateX: 0,
      translateY: 0,
      translateZ: 0,
      rotateY: 0,
      scale: 1,
      opacity: 1,
      zIndex: 200,
    });

    for (const offset of [1, 2, 3, 4, 5]) {
      const right = computeDiamondCardPose(offset, 11, 1366);
      const left = computeDiamondCardPose(-offset, 11, 1366);

      expect(left.translateX).toBe(-right.translateX);
      expect(left.rotateY).toBe(-right.rotateY);
      expect(left.translateY).toBe(right.translateY);
      expect(left.translateZ).toBe(right.translateZ);
      expect(left.scale).toBe(right.scale);
      expect(left.opacity).toBe(right.opacity);
      expect(left.zIndex).toBe(right.zIndex);
    }
  });
});
