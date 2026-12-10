import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadLocaleDictionary } from "../../locales";
import { en } from "../../locales/en";
import { chooseOthersMode, TOPIC_BROWSER_ENABLED } from "./flags";
import {
  canAskCoachToday,
  COACH_DAILY_STORAGE_KEY,
  DAILY_COACH_LIMIT,
  getLocalCoachCount,
  recordLocalCoachRequest,
} from "./guard";
import { clearFilledTopicsCache, loadFilledTopicEntries, loadTopicEntries } from "./loader";
import {
  EXTRA_FORBIDDEN_PHRASES,
  FILLED_TOPIC_IDS,
  isFilledTopic,
  SOMETHING_ELSE_ID,
  TOPIC_IDS,
  TOPIC_REVIEW_STATUS,
  validateTopicEntries,
} from "./schema";
import {
  buildTopicSearchIndex,
  MAX_SEARCH_QUERY_CHARS,
  normalizeText,
  searchTopicIndex,
} from "./search";

const ALL_LOCALE_CODES = [
  "ar", "bn", "de", "en", "es", "fr", "gu", "hi", "id", "it",
  "ja", "kn", "ko", "ml", "mr", "nl", "pa", "pl", "pt", "ru",
  "ta", "te", "th", "tr", "ur", "zh",
] as const;

const NEW_TOPIC_UI_KEYS = [
  "faq.othersButton",
  "faq.topics.intro",
  "faq.topics.searchLabel",
  "faq.topics.searchPlaceholder",
  "faq.topics.resultsCount",
  "faq.topics.emptyTitle",
  "faq.topics.emptyAction",
  "faq.topics.back",
  "faq.topics.backToQuestions",
  "faq.topics.startingPoints",
  "faq.topics.questionCount",
  "faq.topics.notHereLink",
  "faq.topics.loadError",
  "faq.topics.retry",
  "faq.topics.browserError",
  "faq.topics.somethingElse",
  "faq.topics.somethingElseSub",
  "faq.topics.privacyNote",
  "faq.topics.minCharsHint",
  "faq.topics.continue",
  "faq.topics.suggestionsTitle",
  "faq.topics.noAskCoach",
  "faq.topics.localLimitReached",
  ...TOPIC_IDS.map((id) => `faq.topics.name.${id}` as const),
] as const;

describe("D28a Topic Browser schema, content, search, guard, flags, and locales", () => {
  it("defines 14 topics plus something-else, with 10 filled (6-7 entries each, 60+ total) and 4 stubs", async () => {
    expect(TOPIC_IDS).toHaveLength(14);
    expect(SOMETHING_ELSE_ID).toBe("something-else");
    expect(FILLED_TOPIC_IDS).toEqual([
      "aerial",
      "passing",
      "ball-winning",
      "positioning",
      "first-touch",
      "shooting",
      "pressing",
      "defending",
      "transitions",
      "set-pieces",
    ]);

    let totalFilledEntries = 0;
    for (const topicId of TOPIC_IDS) {
      const entries = await loadTopicEntries(topicId, "en");
      const errors = validateTopicEntries(topicId, entries);
      expect(errors, `${topicId} validation errors`).toEqual([]);
      expect(entries.length).toBeGreaterThanOrEqual(6);
      expect(entries.length).toBeLessThanOrEqual(8);
      if (isFilledTopic(topicId)) {
        totalFilledEntries += entries.length;
      }

      for (const entry of entries) {
        expect(entry.reviewStatus).toBe(TOPIC_REVIEW_STATUS);
        expect(entry.tags.length).toBeGreaterThanOrEqual(3);
        expect(entry.tags.length).toBeLessThanOrEqual(6);
        for (const tag of entry.tags) {
          expect(tag).toBe(tag.toLowerCase());
        }
        if (!isFilledTopic(topicId)) {
          expect(entry.answer).toBe("Coming soon.");
        }
      }
    }
    expect(totalFilledEntries).toBeGreaterThanOrEqual(60);
  });

  it("search ranks question match above tag match, is accent-insensitive, handles empty & 500-char input, and finds aerial for 'heading'", async () => {
    clearFilledTopicsCache();
    const entries = await loadFilledTopicEntries("en");
    expect(entries.length).toBeGreaterThanOrEqual(60);

    const index = buildTopicSearchIndex(entries, {
      aerial: "Aerial",
      passing: "Passing",
      positioning: "Positioning",
      "ball-winning": "Ball-winning",
    });

    // Empty query returns nothing
    expect(searchTopicIndex(index, "")).toEqual([]);
    expect(searchTopicIndex(index, "   ")).toEqual([]);

    // Accent-insensitive
    expect(normalizeText("Cáfé Résumé")).toBe("cafe resume");
    const accentedResults = searchTopicIndex(index, "héàdér");
    expect(accentedResults.length).toBeGreaterThan(0);
    expect(accentedResults[0].topicId).toBe("aerial");

    // "heading" finds aerial entries via tags
    const headingResults = searchTopicIndex(index, "heading");
    expect(headingResults.length).toBeGreaterThan(0);
    expect(headingResults.some((r) => r.topicId === "aerial")).toBe(true);

    // Question match ranks above tag-only match
    const customIndex = buildTopicSearchIndex(
      [
        {
          id: "tag-only",
          topicId: "passing",
          question: "How do you play quickly?",
          answer:
            "Keep your head up before receiving so you can play a crisp ball to a teammate in space. Look early and keep it simple.",
          tags: ["passing", "disguise", "tempo"],
          reviewStatus: "unreviewed",
        },
        {
          id: "question-match",
          topicId: "passing",
          question: "How do you disguise a pass?",
          answer:
            "Keep your hips angled one way until the last moment so defenders commit the wrong way. Then play into open space.",
          tags: ["passing", "skill", "deception"],
          reviewStatus: "unreviewed",
        },
      ],
      { passing: "Passing" }
    );
    const ranked = searchTopicIndex(customIndex, "disguise");
    expect(ranked[0].entry.id).toBe("question-match");

    // 500-character input is capped to 100 chars
    const longInput = "header ".repeat(80);
    expect(longInput.length).toBeGreaterThan(500);
    expect(normalizeText(longInput).length).toBeLessThanOrEqual(MAX_SEARCH_QUERY_CHARS);
    const longResults = searchTopicIndex(index, longInput);
    expect(longResults.length).toBeGreaterThan(0);
  });

  describe("daily localStorage guard", () => {
    const store = new Map<string, string>();

    beforeEach(() => {
      store.clear();
      vi.stubGlobal("window", {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => {
            store.set(k, v);
          },
        },
      });
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it("counts up to 3 per day, stores only {day, count}, and resets on a new day", () => {
      const day1 = new Date(2026, 11, 6, 10, 0, 0);
      const day2 = new Date(2026, 11, 7, 9, 0, 0);

      expect(DAILY_COACH_LIMIT).toBe(3);
      expect(canAskCoachToday(day1)).toBe(true);
      expect(getLocalCoachCount(day1)).toBe(0);

      recordLocalCoachRequest(day1);
      recordLocalCoachRequest(day1);
      expect(canAskCoachToday(day1)).toBe(true);
      expect(getLocalCoachCount(day1)).toBe(2);

      recordLocalCoachRequest(day1);
      expect(canAskCoachToday(day1)).toBe(false);
      expect(getLocalCoachCount(day1)).toBe(3);

      const raw = JSON.parse(store.get(COACH_DAILY_STORAGE_KEY)!);
      expect(Object.keys(raw).sort()).toEqual(["count", "day"]);
      expect(raw).toEqual({ day: "2026-12-06", count: 3 });

      // New day resets automatically
      expect(canAskCoachToday(day2)).toBe(true);
      expect(getLocalCoachCount(day2)).toBe(0);
    });

    it("survives a throwing localStorage without crashing", () => {
      vi.stubGlobal("window", {
        localStorage: {
          getItem: () => {
            throw new Error("QuotaExceededError");
          },
          setItem: () => {
            throw new Error("SecurityError");
          },
        },
      });

      expect(canAskCoachToday()).toBe(true);
      expect(getLocalCoachCount()).toBe(0);
      expect(() => recordLocalCoachRequest()).not.toThrow();
    });
  });

  it("chooser function returns 'browser' when enabled and 'coach' when disabled", () => {
    expect(TOPIC_BROWSER_ENABLED).toBe(true);
    expect(chooseOthersMode(true)).toBe("browser");
    expect(chooseOthersMode(false)).toBe("coach");
    expect(chooseOthersMode()).toBe("browser");
  });

  it("includes every new UI key in all 26 locale files with non-empty ar/ur and no forbidden phrases", async () => {
    for (const code of ALL_LOCALE_CODES) {
      const dict = (await loadLocaleDictionary(code)) as Record<string, string>;
      for (const key of NEW_TOPIC_UI_KEYS) {
        expect(typeof dict[key], `${code}.${key}`).toBe("string");
        expect(dict[key].trim().length, `${code}.${key} non-empty`).toBeGreaterThan(0);
      }
      expect(dict["faq.topics.resultsCount"]).toContain("{count}");
      expect(dict["faq.topics.questionCount"]).toContain("{count}");
      expect(dict["faq.topics.minCharsHint"]).toContain("{min}");
    }

    // Forbidden-phrase check over all new English UI keys
    for (const key of NEW_TOPIC_UI_KEYS) {
      const val = en[key as keyof typeof en].toLowerCase();
      for (const phrase of EXTRA_FORBIDDEN_PHRASES) {
        expect(val, `${key} forbidden "${phrase}"`).not.toContain(phrase);
      }
      expect(val, `${key} percent sign`).not.toContain("%");
    }
  });
});
