import { describe, expect, it } from "vitest";
import { deriveAttributes, type EnginePlayer } from "./index";

function makePlayer(overrides: Partial<EnginePlayer> = {}): EnginePlayer {
  return {
    id: "ovr_test",
    name: "Override Test",
    position: "CM",
    canAlsoPlay: [],
    role: "None",
    strengths: [],
    weaknesses: [],
    preferredFoot: "Right",
    ...overrides,
  };
}

describe("D6c Explicit Attribute Override + Strength/Weakness Deltas", () => {
  it("explicit value 70 plus a strength +10 gives 80", () => {
    const res = deriveAttributes(
      makePlayer({
        strengths: ["Composure"], // composure: +10, passing: +6
        explicitAttributes: { composure: 70 },
      })
    );
    expect(res.warnings).toEqual([]);
    expect(res.value.attributes.composure).toBe(80);
  });

  it("explicit value 70 plus a weakness -10 gives 60", () => {
    const res = deriveAttributes(
      makePlayer({
        weaknesses: ["Composure"], // composure: -10, firstTouch: -6
        explicitAttributes: { composure: 70 },
      })
    );
    expect(res.warnings).toEqual([]);
    expect(res.value.attributes.composure).toBe(60);
  });

  it("clamps explicit + strength at 99 and explicit + weakness at 1", () => {
    const high = deriveAttributes(
      makePlayer({
        strengths: ["Composure"], // +10
        explicitAttributes: { composure: 95 },
      })
    );
    expect(high.value.attributes.composure).toBe(99);

    const low = deriveAttributes(
      makePlayer({
        weaknesses: ["Composure"], // -10
        explicitAttributes: { composure: 5 },
      })
    );
    expect(low.value.attributes.composure).toBe(1);
  });

  it("no strength or weakness leaves explicit value unchanged (even when role has boosts)", () => {
    const plain = deriveAttributes(
      makePlayer({
        explicitAttributes: { composure: 70, passing: 70 },
      })
    );
    expect(plain.value.attributes.composure).toBe(70);
    expect(plain.value.attributes.passing).toBe(70);

    const withRole = deriveAttributes(
      makePlayer({
        role: "Playmaker", // boosts passing +9, composure +7
        explicitAttributes: { composure: 70, passing: 70 },
      })
    );
    expect(withRole.value.attributes.composure).toBe(70);
    expect(withRole.value.attributes.passing).toBe(70);
  });
});
