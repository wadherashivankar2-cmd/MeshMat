import { describe, expect, it } from "vitest";
import { findLanguage } from "./languages";

describe("findLanguage", () => {
  it("matches exact language codes before any name or substring", () => {
    const ur = findLanguage("ur");
    expect(ur?.id).toBe("ur");
    expect(ur?.name).toBe("Urdu");
    expect(ur?.rtl).toBe(true);

    const tr = findLanguage("tr");
    expect(tr?.id).toBe("tr");
    expect(tr?.name).toBe("Turkish");
    expect(tr?.rtl).toBe(false);
  });

  it("matches exact case-insensitive names and returns undefined for unknown inputs", () => {
    const urduByName = findLanguage("Urdu");
    expect(urduByName?.id).toBe("ur");
    expect(urduByName?.name).toBe("Urdu");

    expect(findLanguage("urdu")?.id).toBe("ur");
    expect(findLanguage("unknown")).toBeUndefined();
    expect(findLanguage("")).toBeUndefined();
  });
});
