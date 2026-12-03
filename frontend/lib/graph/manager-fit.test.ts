import { describe, it, expect } from "vitest";
import {
  computeManagerFit,
  computeTeamManagerFit,
  getManagerDefaultFormation,
  formatManagerFit,
} from "../manager-fit";

describe("manager-fit (D20a)", () => {
  const averageAttrs = {
    passing: 70,
    vision: 70,
    composure: 70,
    firstTouch: 70,
    workRate: 70,
    stamina: 70,
    acceleration: 70,
    positioning: 70,
    strength: 70,
    marking: 70,
    longPassing: 70,
    finishing: 70,
    pace: 70,
  };

  it("returns 0 for an average (70) player across all managers", () => {
    expect(computeManagerFit(averageAttrs, "Brian Clough")).toBe(0);
    expect(computeManagerFit(averageAttrs, "Pep Guardiola")).toBe(0);
    expect(computeManagerFit(averageAttrs, "José Mourinho")).toBe(0);
    expect(computeManagerFit(averageAttrs, "Ralf Rangnick")).toBe(0);
  });

  it("scores high workRate higher for Rangnick than Pep", () => {
    const pressingRunner = {
      ...averageAttrs,
      workRate: 95,
      stamina: 85,
      acceleration: 85,
    };
    const rangnickFit = computeManagerFit(pressingRunner, "Ralf Rangnick");
    const pepFit = computeManagerFit(pressingRunner, "Pep Guardiola");
    expect(rangnickFit).toBeGreaterThan(pepFit);
    expect(pepFit).toBe(0);
    expect(rangnickFit).toBeGreaterThan(0);
  });

  it("clamps manager fit delta strictly to [-3, +3]", () => {
    const elite = {
      workRate: 99,
      stamina: 99,
      acceleration: 99,
      passing: 99,
      vision: 99,
      composure: 99,
      firstTouch: 99,
      positioning: 99,
      strength: 99,
      marking: 99,
      longPassing: 99,
      finishing: 99,
      pace: 99,
    };
    const weak = {
      workRate: 30,
      stamina: 30,
      acceleration: 30,
      passing: 30,
      vision: 30,
      composure: 30,
      firstTouch: 30,
      positioning: 30,
      strength: 30,
      marking: 30,
      longPassing: 30,
      finishing: 30,
      pace: 30,
    };

    for (const mgr of ["Brian Clough", "Pep Guardiola", "José Mourinho", "Ralf Rangnick"]) {
      expect(computeManagerFit(elite, mgr)).toBe(3);
      expect(computeManagerFit(weak, mgr)).toBe(-3);
    }
  });

  it("is deterministic across repeated calls and formats deltas cleanly", () => {
    const player = { ...averageAttrs, passing: 85, vision: 85, composure: 80, firstTouch: 80 };
    const first = computeManagerFit(player, "Pep Guardiola");
    const second = computeManagerFit(player, "Pep Guardiola");
    expect(first).toBe(second);
    expect(first).toBeGreaterThan(0);
    expect(formatManagerFit(first)).toBe(`+${first}`);
    expect(formatManagerFit(0)).toBe("0");
    expect(formatManagerFit(-2)).toBe("-2");
  });

  it("maps manager default formations accurately and computes team fit", () => {
    expect(getManagerDefaultFormation("Brian Clough")).toBe("4-4-2");
    expect(getManagerDefaultFormation("Pep Guardiola")).toBe("4-3-3");
    expect(getManagerDefaultFormation("José Mourinho")).toBe("4-2-3-1");
    expect(getManagerDefaultFormation("Ralf Rangnick")).toBe("4-4-2");
    expect(computeTeamManagerFit([], "Pep Guardiola")).toBe(0);
  });
});
