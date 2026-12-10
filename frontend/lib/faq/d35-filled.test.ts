import { describe, expect, it } from "vitest";
import { OTHERS_ENTRY, SHARED_IMPROVE_ENTRIES } from "./content/en/shared";
import { loadFaqGroup, mergeLocaleFaqEntries } from "./loader";
import {
  getVisibleStartingTopics,
  getVisibleTopicIds,
} from "./topics/filter";
import { EXTRA_FORBIDDEN_PHRASES, FILLED_TOPIC_IDS, isFilledTopic } from "./topics/schema";
import { FAQ_GROUPS, FILLED_GROUPS, type FaqEntry, type FaqGroup } from "./types";
import { answerToText, validateFaqGroup } from "./validator";

const EXPECTED_GROUP_IDS: Record<Exclude<FaqGroup, "CB" | "ST">, readonly string[]> = {
  GK: [
    "gk-starting-position",
    "gk-first-pass-under-press",
    "gk-claim-or-stay-cross",
    "gk-organize-back-line",
    "gk-one-v-one-angle",
    "improve-weak-foot",
    "improve-scan-before-ball",
    "gk-role-sweeper",
    "gk-role-long-distribution",
    "others-ask-coach",
  ],
  FB: [
    "fb-overlap-timing",
    "fb-defend-back-post",
    "fb-receive-on-touchline",
    "fb-show-winger-outside",
    "fb-recover-after-loss",
    "improve-weak-foot",
    "improve-scan-before-ball",
    "fb-role-to-cb",
    "fb-role-to-wide",
    "others-ask-coach",
  ],
  DM: [
    "dm-escape-cover-shadow",
    "dm-screen-center-backs",
    "dm-switch-play",
    "dm-counter-press-delay",
    "dm-half-turn-receive",
    "improve-weak-foot",
    "improve-scan-before-ball",
    "dm-role-to-cb",
    "dm-role-to-cm",
    "others-ask-coach",
  ],
  CM: [
    "cm-find-pockets",
    "cm-arrive-in-box",
    "cm-support-angles",
    "cm-press-trigger",
    "cm-one-two-tempo",
    "improve-weak-foot",
    "improve-scan-before-ball",
    "cm-role-to-dm",
    "cm-role-to-am",
    "others-ask-coach",
  ],
  AM: [
    "am-half-space-pocket",
    "am-turn-or-layoff",
    "am-weight-through-ball",
    "am-press-from-behind",
    "am-create-shot-edge",
    "improve-weak-foot",
    "improve-scan-before-ball",
    "am-role-to-wide",
    "am-role-to-st",
    "others-ask-coach",
  ],
  WIDE: [
    "wide-hug-touchline",
    "wide-beat-fullback",
    "wide-far-post-run",
    "wide-cutback-choice",
    "wide-track-fullback",
    "improve-weak-foot",
    "improve-scan-before-ball",
    "wide-role-to-am",
    "wide-role-to-fb",
    "others-ask-coach",
  ],
};

describe("D35: All 8 FAQ groups filled & unfilled topics hidden", () => {
  it("FILLED_GROUPS includes all 8 groups and every group passes validator with real answers", async () => {
    expect(FILLED_GROUPS).toEqual(FAQ_GROUPS);

    for (const group of FAQ_GROUPS) {
      const entries = await loadFaqGroup(group, "en");
      expect(validateFaqGroup(group, entries), `${group} validation errors`).toEqual([]);

      expect(entries.filter((e) => e.kind === "position")).toHaveLength(5);
      expect(entries.filter((e) => e.kind === "improve")).toHaveLength(2);
      expect(entries.filter((e) => e.kind === "roles")).toHaveLength(2);
      expect(entries.filter((e) => e.kind === "others")).toHaveLength(1);

      expect(entries[5]).toBe(SHARED_IMPROVE_ENTRIES[0]);
      expect(entries[6]).toBe(SHARED_IMPROVE_ENTRIES[1]);
      expect(entries[9]).toBe(OTHERS_ENTRY);

      for (const entry of entries) {
        if (entry.kind === "position" || entry.kind === "roles") {
          const text = answerToText(entry.answer);
          expect(text).not.toBe("Coming soon.");
          const lower = text.toLowerCase();
          for (const phrase of EXTRA_FORBIDDEN_PHRASES) {
            expect(lower).not.toContain(phrase);
          }
        }
      }

      if (group !== "CB" && group !== "ST") {
        expect(entries.map((e) => e.id)).toEqual(EXPECTED_GROUP_IDS[group]);
      }
    }
  });

  it("preserves Coming soon. fallback in loader for a synthetic unfilled group fixture", async () => {
    const syntheticEntries: FaqEntry[] = [
      { id: "syn-1", kind: "position", question: "Q1?", answer: "Coming soon." },
      { id: "syn-2", kind: "position", question: "Q2?", answer: "Coming soon." },
      { id: "syn-3", kind: "position", question: "Q3?", answer: "Coming soon." },
      { id: "syn-4", kind: "position", question: "Q4?", answer: "Coming soon." },
      { id: "syn-5", kind: "position", question: "Q5?", answer: "Coming soon." },
      SHARED_IMPROVE_ENTRIES[0],
      SHARED_IMPROVE_ENTRIES[1],
      { id: "syn-r1", kind: "roles", question: "R1?", answer: "Coming soon." },
      { id: "syn-r2", kind: "roles", question: "R2?", answer: "Coming soon." },
      OTHERS_ENTRY,
    ];

    const merged = mergeLocaleFaqEntries(syntheticEntries, {
      "syn-1": { question: "Translated Q1?" },
    });
    expect(merged[0].question).toBe("Translated Q1?");
    expect(merged[0].answer).toBe("Coming soon.");
    expect(merged[7].answer).toBe("Coming soon.");

    const missingLocale = await loadFaqGroup("GK", "xx", async () => ({}));
    expect(missingLocale).toHaveLength(10);
  });

  it("topic filter excludes unfilled topics and starting-points hint keeps only filled topics", () => {
    const visible = getVisibleTopicIds();
    expect([...visible].sort()).toEqual([...FILLED_TOPIC_IDS].sort());
    expect(visible).toHaveLength(10);
    for (const id of visible) {
      expect(isFilledTopic(id)).toBe(true);
    }

    for (const group of FAQ_GROUPS) {
      const hint = getVisibleStartingTopics(group);
      for (const id of hint) {
        expect(isFilledTopic(id)).toBe(true);
      }
    }

    const emptyHint = getVisibleStartingTopics("GK", undefined, () => false);
    expect(emptyHint).toEqual([]);
  });
});
