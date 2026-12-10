import { describe, expect, it } from "vitest";
import { FORMATIONS } from "@/lib/formations";
import { SAMPLE_NEUTRAL_XI, SAMPLE_BENCH_RESERVES } from "@/lib/neutral-squad";
import type { PlayerRosterItem } from "@/lib/api";
import {
  buildOptimalXIFromRoster,
  recommendBestFormation,
  scorePlayerForSlot,
} from "./formation-recommender";

function makePlayer(id: string, name: string, number: number, position: string, strengths: string[] = []): PlayerRosterItem {
  return {
    id,
    name,
    number,
    position,
    status: "bench",
    playing: true,
    reportCount: 0,
    strengths,
  };
}

describe("Auto-build & Formation Recommender", () => {
  it("builds an optimal 11-player XI from bench/roster without overwriting already placed players", () => {
    const formation = FORMATIONS["4-3-3"];
    const customSt = makePlayer("custom_st", "Custom Striker", 99, "ST", ["Clinical finishing"]);
    const existing = { st: customSt };
    const pool = [...SAMPLE_NEUTRAL_XI, ...SAMPLE_BENCH_RESERVES];

    const { nextAssignments, newlyAssignedSlotIds } = buildOptimalXIFromRoster(
      formation.slots,
      pool,
      existing
    );

    expect(Object.keys(nextAssignments)).toHaveLength(11);
    expect(nextAssignments.st.id).toBe("custom_st");
    expect(newlyAssignedSlotIds).toHaveLength(10);
    expect(nextAssignments.gk.position).toBe("GK");
  });

  it("scores GK significantly higher for GK slot than outfield players", () => {
    const gkSlot = FORMATIONS["4-4-2"].slots.find((s) => s.id === "gk")!;
    const gk = makePlayer("p1", "Keeper", 1, "GK");
    const st = makePlayer("p2", "Striker", 9, "ST");
    expect(scorePlayerForSlot(gk, gkSlot)).toBeGreaterThan(scorePlayerForSlot(st, gkSlot) + 50);
  });

  it("returns null recommendation when fewer than 11 players exist", () => {
    expect(recommendBestFormation(SAMPLE_NEUTRAL_XI.slice(0, 10))).toBeNull();
  });

  it("recommends a formation with fit score and specific reason once >= 11 players exist", () => {
    const squad352: PlayerRosterItem[] = [
      makePlayer("1", "GK", 1, "GK"),
      makePlayer("2", "CB1", 4, "CB", ["Tackling", "Aerial"]),
      makePlayer("3", "CB2", 5, "CB", ["Tackling", "Strength"]),
      makePlayer("4", "CB3", 6, "CB", ["Interceptions", "Passing"]),
      makePlayer("5", "LB", 3, "LB", ["Pace", "Stamina"]),
      makePlayer("6", "RB", 2, "RB", ["Pace", "Stamina"]),
      makePlayer("7", "CM1", 8, "CM", ["Passing", "Vision"]),
      makePlayer("8", "CM2", 16, "CM", ["Passing", "Stamina"]),
      makePlayer("9", "AM", 10, "AM", ["Vision", "Dribbling"]),
      makePlayer("10", "ST1", 9, "ST", ["Clinical finishing", "Pace"]),
      makePlayer("11", "ST2", 11, "ST", ["Clinical finishing", "Pace"]),
    ];

    const recEn = recommendBestFormation(squad352, "en");
    const recDe = recommendBestFormation(squad352, "de");
    expect(recEn).not.toBeNull();
    expect(recEn!.fitScore).toBeGreaterThanOrEqual(72);
    expect(recEn!.fitScore).toBeLessThanOrEqual(99);
    expect(recEn!.reason.length).toBeGreaterThan(15);
    expect(recDe!.reason).not.toBe(recEn!.reason);
  });
});
