import type { FaqGroup } from "../types";
import {
  countWords,
  DISALLOWED_TOPIC_WORDS,
  FORBIDDEN_PHRASES,
  splitSentences,
} from "../validator";

export const TOPIC_IDS = [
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
  "attacking",
  "dribbling",
  "communication",
  "decision-making",
] as const;

export type TopicId = (typeof TOPIC_IDS)[number];

export const SOMETHING_ELSE_ID = "something-else" as const;
export type AllTopicCardId = TopicId | typeof SOMETHING_ELSE_ID;

export const FILLED_TOPIC_IDS: readonly TopicId[] = [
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
] as const;

export const TOPIC_REVIEW_STATUS = "unreviewed" as const;

export interface TopicEntry {
  id: string;
  topicId: TopicId;
  question: string;
  answer: string;
  tags: readonly string[];
  reviewStatus: typeof TOPIC_REVIEW_STATUS;
}

export interface PartialTopicLocaleEntry {
  question?: string;
  answer?: string;
}

export type PartialTopicLocaleMap = Partial<Record<string, PartialTopicLocaleEntry>>;

export const POSITION_STARTING_TOPICS: Record<
  FaqGroup,
  readonly [TopicId, TopicId, TopicId]
> = {
  CB: ["aerial", "defending", "positioning"],
  FB: ["defending", "positioning", "passing"],
  DM: ["ball-winning", "passing", "pressing"],
  CM: ["passing", "first-touch", "transitions"],
  AM: ["first-touch", "shooting", "passing"],
  WIDE: ["transitions", "passing", "shooting"],
  ST: ["shooting", "positioning", "first-touch"],
  GK: ["set-pieces", "positioning", "passing"],
};

export const EXTRA_FORBIDDEN_PHRASES = [
  ...FORBIDDEN_PHRASES,
  "expert-reviewed",
  "verified by",
] as const;

const HTML_OR_MD_RE = /<[^>]+>|\*\*|__|\[[^\]]+\]\([^)]+\)|^#{1,6}\s/m;
const PERCENT_OR_STAT_RE = /%|\b\d+\s*(?:percent|pct|out of \d+)\b/i;

export function isFilledTopic(topicId: TopicId): boolean {
  return FILLED_TOPIC_IDS.includes(topicId);
}

export function validateTopicEntries(
  topicId: TopicId,
  entries: readonly TopicEntry[]
): string[] {
  const errors: string[] = [];
  const filled = isFilledTopic(topicId);

  if (entries.length < 6 || entries.length > 8) {
    errors.push(`${topicId}: expected 6-8 entries, got ${entries.length}`);
    return errors;
  }

  const seenIds = new Set<string>();

  for (let idx = 0; idx < entries.length; idx++) {
    const entry = entries[idx];

    if (entry.topicId !== topicId) {
      errors.push(`${topicId}[${idx}]: topicId "${entry.topicId}" does not match "${topicId}"`);
    }

    if (!entry.id || !/^[a-z0-9-]+$/.test(entry.id)) {
      errors.push(`${topicId}[${idx}]: invalid slug id "${entry.id}"`);
    }
    if (seenIds.has(entry.id)) {
      errors.push(`${topicId}: duplicate id "${entry.id}"`);
    }
    seenIds.add(entry.id);

    if (entry.reviewStatus !== TOPIC_REVIEW_STATUS) {
      errors.push(
        `${topicId} (${entry.id}): reviewStatus must be "unreviewed", got "${String(entry.reviewStatus)}"`
      );
    }

    if (entry.question.length === 0 || entry.question.length > 70) {
      errors.push(
        `${topicId} (${entry.id}): question length ${entry.question.length} must be 1-70 chars`
      );
    }

    if (!Array.isArray(entry.tags) || entry.tags.length < 3 || entry.tags.length > 6) {
      errors.push(`${topicId} (${entry.id}): must have 3 to 6 tags`);
    } else {
      for (const tag of entry.tags) {
        if (!tag || tag !== tag.toLowerCase() || !/^[a-z0-9-]+(?:\s[a-z0-9-]+)*$/.test(tag)) {
          errors.push(`${topicId} (${entry.id}): tag "${tag}" must be lowercase English`);
        }
      }
    }

    if (HTML_OR_MD_RE.test(entry.question) || HTML_OR_MD_RE.test(entry.answer)) {
      errors.push(`${topicId} (${entry.id}): HTML or markdown detected`);
    }

    const combined = `${entry.question} ${entry.answer}`;
    const lowerCombined = combined.toLowerCase();

    for (const phrase of EXTRA_FORBIDDEN_PHRASES) {
      if (lowerCombined.includes(phrase)) {
        errors.push(`${topicId} (${entry.id}): contains forbidden phrase "${phrase}"`);
      }
    }

    for (const word of DISALLOWED_TOPIC_WORDS) {
      const re = new RegExp(`\\b${word}\\b`, "i");
      if (re.test(combined)) {
        errors.push(`${topicId} (${entry.id}): contains disallowed topic "${word}"`);
      }
    }

    if (PERCENT_OR_STAT_RE.test(combined)) {
      errors.push(`${topicId} (${entry.id}): percentage or statistic is not allowed`);
    }

    if (!filled) {
      if (entry.answer !== "Coming soon.") {
        errors.push(
          `${topicId} (${entry.id}): stub answer must be "Coming soon.", got "${entry.answer}"`
        );
      }
      continue;
    }

    const words = countWords(entry.answer);
    if (words < 30 || words > 60) {
      errors.push(`${topicId} (${entry.id}): answer word count is ${words} (must be 30-60)`);
    }

    const sentences = splitSentences(entry.answer);
    if (sentences.length === 0) {
      errors.push(`${topicId} (${entry.id}): answer has no sentences`);
      continue;
    }

    const sentenceCounts = sentences.map(countWords);
    const maxSentence = Math.max(...sentenceCounts);
    const avgSentence = words / sentences.length;

    if (maxSentence > 22) {
      errors.push(`${topicId} (${entry.id}): max sentence length is ${maxSentence} (max 22)`);
    }
    if (avgSentence > 14) {
      errors.push(
        `${topicId} (${entry.id}): avg sentence length is ${avgSentence.toFixed(1)} (max 14)`
      );
    }
  }

  return errors;
}
