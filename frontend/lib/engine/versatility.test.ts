import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ENGINE_CONFIG,
  NATURAL_ZONES,
  POSITION_CODES,
  effectiveAttributes,
  toEnginePlayer,
  zoneFit,
} from "./index";

interface SeedPlayerRecord {
  id: string;
  name: string;
  position: string;
  canAlsoPlay?: string[];
}

function loadSeedPlayers(): SeedPlayerRecord[] {
  const seedPath = path.resolve(__dirname, "../../../backend/seed/data/players.json");
  return JSON.parse(fs.readFileSync(seedPath, "utf-8")) as SeedPlayerRecord[];
}

describe("D6c Seed Versatility (canAlsoPlay)", () => {
  it("Ashley Cole placed in an LW zone has zero zone penalty; placed in an RW zone still has the normal penalty", () => {
    const players = loadSeedPlayers();
    const coleRaw = players.find((p) => p.id === "ply_05" || p.name.includes("Cole"));
    expect(coleRaw).toBeDefined();
    expect(coleRaw?.canAlsoPlay).toEqual(["LW", "LM"]);

    const coleEngine = toEnginePlayer(coleRaw);
    expect(coleEngine.warnings).toEqual([]);

    const lwZone = NATURAL_ZONES.LW[0];
    const rwZone = NATURAL_ZONES.RW[0];

    const fitLw = zoneFit(coleEngine.value, lwZone);
    const effLw = effectiveAttributes(coleEngine.value, lwZone);
    expect(fitLw.isNatural).toBe(true);
    expect(fitLw.penalty).toBe(0);
    expect(effLw.value.penalty).toBe(0);

    const fitRw = zoneFit(coleEngine.value, rwZone);
    const effRw = effectiveAttributes(coleEngine.value, rwZone);
    expect(fitRw.isNatural).toBe(false);
    expect(fitRw.penalty).toBe(ENGINE_CONFIG.positionFit.penaltyCap);
    expect(effRw.value.penalty).toBe(ENGINE_CONFIG.positionFit.penaltyCap);
  });

  it("all seeded canAlsoPlay codes are valid engine POSITION_CODES", () => {
    const players = loadSeedPlayers();
    for (const p of players) {
      for (const code of p.canAlsoPlay ?? []) {
        expect(POSITION_CODES).toContain(code);
      }
    }
  });
});
