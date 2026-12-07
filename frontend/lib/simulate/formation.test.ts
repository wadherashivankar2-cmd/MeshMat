import { describe, expect, it } from "vitest";
import { DEFAULT_FORMATION_ID } from "@/lib/formations";
import { chooseSimulateFormationId } from "./formation";

describe("chooseSimulateFormationId", () => {
  it("returns the stored squad formation when present in non-demo mode", () => {
    expect(
      chooseSimulateFormationId({
        storedSquadFormationId: "4-2-3-1",
        isDemoMode: false,
      })
    ).toBe("4-2-3-1");

    expect(
      chooseSimulateFormationId({
        storedSquadFormationId: "4-3-3",
        isDemoMode: false,
      })
    ).toBe("4-3-3");
  });

  it("falls back to DEFAULT_FORMATION_ID when stored formation is absent", () => {
    expect(
      chooseSimulateFormationId({
        storedSquadFormationId: null,
        isDemoMode: false,
      })
    ).toBe(DEFAULT_FORMATION_ID);

    expect(
      chooseSimulateFormationId({
        storedSquadFormationId: undefined,
        isDemoMode: false,
      })
    ).toBe(DEFAULT_FORMATION_ID);

    expect(
      chooseSimulateFormationId({
        storedSquadFormationId: "",
        isDemoMode: false,
      })
    ).toBe(DEFAULT_FORMATION_ID);
  });

  it("keeps the demo formation when isDemoMode is true", () => {
    expect(
      chooseSimulateFormationId({
        storedSquadFormationId: "5-4-1",
        isDemoMode: true,
        demoFormationId: "4-3-3",
      })
    ).toBe("4-3-3");

    expect(
      chooseSimulateFormationId({
        storedSquadFormationId: "3-5-2",
        isDemoMode: true,
      })
    ).toBe(DEFAULT_FORMATION_ID);
  });
});

