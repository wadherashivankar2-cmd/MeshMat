import { describe, expect, it } from "vitest";
import { loadFaqGroup, mergeLocaleFaqEntries } from "./loader";
import { mapPositionToFaqGroup } from "./positions";
import { FAQ_GROUPS, FILLED_GROUPS } from "./types";
import { validateFaqGroup } from "./validator";
import { SHARED_IMPROVE_ENTRIES } from "./content/en/shared";
import { en } from "../locales/en";
import { loadLocaleDictionary } from "../locales";

const ALL_LOCALE_CODES = [
  "ar", "bn", "de", "en", "es", "fr", "gu", "hi", "id", "it",
  "ja", "kn", "ko", "ml", "mr", "nl", "pa", "pl", "pt", "ru",
  "ta", "te", "th", "tr", "ur", "zh",
] as const;

const FAQ_UI_KEYS = [
  "faq.heading",
  "faq.group.position",
  "faq.group.improve",
  "faq.group.roles",
  "faq.othersButton",
  "faq.comingSoon",
  "faq.coachTitle",
  "faq.coachNote",
  "faq.coachPlaceholder",
  "faq.coachSend",
  "faq.coachCounter",
  "faq.coachRemaining",
  "faq.coachBusy",
  "faq.coachLimit",
] as const;

describe("Position FAQ schema, content, and validator", () => {
  it("validates all 8 groups (10 entries, 5/2/2/1 order, plain-language & safety rules)", async () => {
    for (const group of FAQ_GROUPS) {
      const entries = await loadFaqGroup(group, "en");
      const errors = validateFaqGroup(group, entries);
      expect(errors, `${group} validation errors`).toEqual([]);

      expect(entries.filter((e) => e.kind === "position")).toHaveLength(5);
      expect(entries.filter((e) => e.kind === "improve")).toHaveLength(2);
      expect(entries.filter((e) => e.kind === "roles")).toHaveLength(2);
      expect(entries.filter((e) => e.kind === "others")).toHaveLength(1);

      // The 2 shared improve entries must be identical objects across every group
      expect(entries[5]).toBe(SHARED_IMPROVE_ENTRIES[0]);
      expect(entries[6]).toBe(SHARED_IMPROVE_ENTRIES[1]);

      if (!FILLED_GROUPS.includes(group)) {
        for (const e of entries) {
          if (e.kind === "position" || e.kind === "roles") {
            expect(e.answer).toBe("Coming soon.");
          }
        }
      }
    }
  });

  it("maps all app position codes to the 8 FAQ groups", () => {
    expect(mapPositionToFaqGroup("GK")).toBe("GK");
    expect(mapPositionToFaqGroup("CB")).toBe("CB");
    expect(mapPositionToFaqGroup("LB")).toBe("FB");
    expect(mapPositionToFaqGroup("RB")).toBe("FB");
    expect(mapPositionToFaqGroup("LWB")).toBe("FB");
    expect(mapPositionToFaqGroup("RWB")).toBe("FB");
    expect(mapPositionToFaqGroup("DM")).toBe("DM");
    expect(mapPositionToFaqGroup("CM")).toBe("CM");
    expect(mapPositionToFaqGroup("AM")).toBe("AM");
    expect(mapPositionToFaqGroup("LM")).toBe("WIDE");
    expect(mapPositionToFaqGroup("RM")).toBe("WIDE");
    expect(mapPositionToFaqGroup("LW")).toBe("WIDE");
    expect(mapPositionToFaqGroup("RW")).toBe("WIDE");
    expect(mapPositionToFaqGroup("SS")).toBe("ST");
    expect(mapPositionToFaqGroup("ST")).toBe("ST");
  });

  it("falls back per entry to English while preserving English order and ids", async () => {
    const enCb = await loadFaqGroup("CB", "en");
    const fakeQuestion = "Fake locale question?";
    const fakeAnswer =
      "Fake locale answer with enough words to replace just one entry while keeping the rest.";

    const merged = await loadFaqGroup("CB", "xx", async () => ({
      [enCb[0].id]: {
        question: fakeQuestion,
        answer: fakeAnswer,
      },
    }));

    expect(merged).toHaveLength(10);
    expect(merged.map((e) => e.id)).toEqual(enCb.map((e) => e.id));
    expect(merged[0].question).toBe(fakeQuestion);
    expect(merged[0].answer).toBe(fakeAnswer);
    for (let i = 1; i < 10; i++) {
      expect(merged[i]).toEqual(enCb[i]);
    }

    // mergeLocaleFaqEntries ignores unknown ids and never changes order
    const withUnknown = mergeLocaleFaqEntries(enCb, {
      "non-existent-id": { question: "Should not appear" },
    });
    expect(withUnknown).toEqual(enCb);
  });

  it("includes every new FAQ UI key in all 26 locale files", async () => {
    for (const code of ALL_LOCALE_CODES) {
      const dict = await loadLocaleDictionary(code);
      for (const key of FAQ_UI_KEYS) {
        expect(typeof dict[key], `${code}.${key}`).toBe("string");
        expect(dict[key].trim().length, `${code}.${key} non-empty`).toBeGreaterThan(0);
      }
      expect(en["faq.heading"]).toBe("Frequently asked questions");
      expect(dict["faq.coachCounter"]).toContain("{count}");
      expect(dict["faq.coachCounter"]).toContain("{max}");
      expect(dict["faq.coachRemaining"]).toContain("{remaining}");
    }
  });
});
