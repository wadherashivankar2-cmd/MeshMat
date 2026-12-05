import {
  EXPECTED_ENTRY_ORDER,
  FILLED_GROUPS,
  type FaqEntry,
  type FaqGroup,
} from "./types";

export const FORBIDDEN_PHRASES = [
  "validated",
  "100+ languages",
  "set pieces calibrated",
  "fifa-like",
  "powered by neo4j",
  "neo4j",
  "most asked",
  "top questions from users",
] as const;

export const DISALLOWED_TOPIC_WORDS = [
  "injury",
  "injuries",
  "diet",
  "diets",
  "supplement",
  "supplements",
  "medication",
  "medications",
] as const;

const HTML_OR_MD_RE = /<[^>]+>|\*\*|__|\[[^\]]+\]\([^)]+\)|^#{1,6}\s/m;

export function answerToText(answer: string | string[]): string {
  return Array.isArray(answer) ? answer.join(" ") : answer;
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

export function splitSentences(text: string): string[] {
  return text
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export function validateFaqGroup(
  group: FaqGroup,
  entries: readonly FaqEntry[]
): string[] {
  const errors: string[] = [];
  const isFilled = FILLED_GROUPS.includes(group);

  if (entries.length !== 10) {
    errors.push(`${group}: expected 10 entries, got ${entries.length}`);
    return errors;
  }

  const seenIds = new Set<string>();

  entries.forEach((entry, idx) => {
    const expectedKind = EXPECTED_ENTRY_ORDER[idx];
    if (entry.kind !== expectedKind) {
      errors.push(
        `${group}[${idx}] (${entry.id}): expected kind "${expectedKind}", got "${entry.kind}"`
      );
    }

    if (!entry.id || !/^[a-z0-9-]+$/.test(entry.id)) {
      errors.push(`${group}[${idx}]: invalid slug id "${entry.id}"`);
    }
    if (seenIds.has(entry.id)) {
      errors.push(`${group}: duplicate id "${entry.id}"`);
    }
    seenIds.add(entry.id);

    if (entry.question.length > 70) {
      errors.push(
        `${group}[${idx}] (${entry.id}): question exceeds 70 chars (${entry.question.length})`
      );
    }

    const qLower = entry.question.toLowerCase();
    for (const phrase of FORBIDDEN_PHRASES) {
      if (qLower.includes(phrase)) {
        errors.push(`${group} (${entry.id}): question contains forbidden phrase "${phrase}"`);
      }
    }

    if (entry.kind === "others") {
      if (answerToText(entry.answer).trim() !== "") {
        errors.push(`${group} (${entry.id}): "others" entry must have empty answer`);
      }
      return;
    }

    if (Array.isArray(entry.answer) && entry.answer.length > 4) {
      errors.push(`${group} (${entry.id}): answer array has ${entry.answer.length} steps (max 4)`);
    }

    const rawText = answerToText(entry.answer);
    if (HTML_OR_MD_RE.test(rawText) || HTML_OR_MD_RE.test(entry.question)) {
      errors.push(`${group} (${entry.id}): HTML or markdown detected`);
    }

    const lowerText = rawText.toLowerCase();
    for (const phrase of FORBIDDEN_PHRASES) {
      if (lowerText.includes(phrase)) {
        errors.push(`${group} (${entry.id}): answer contains forbidden phrase "${phrase}"`);
      }
    }

    for (const word of DISALLOWED_TOPIC_WORDS) {
      const re = new RegExp(`\\b${word}\\b`, "i");
      if (re.test(rawText) || re.test(entry.question)) {
        errors.push(`${group} (${entry.id}): disallowed topic "${word}"`);
      }
    }

    if (rawText.includes("%") || entry.question.includes("%")) {
      errors.push(`${group} (${entry.id}): percent sign "%" is not allowed`);
    }

    const shouldValidateProse = isFilled || entry.kind === "improve";
    if (!shouldValidateProse) {
      if (entry.answer !== "Coming soon.") {
        errors.push(
          `${group} (${entry.id}): unfilled group answer must be "Coming soon.", got "${rawText}"`
        );
      }
      return;
    }

    const words = countWords(rawText);
    if (words < 30 || words > 60) {
      errors.push(`${group} (${entry.id}): answer word count is ${words} (must be 30-60)`);
    }

    const sentences = splitSentences(rawText);
    if (sentences.length === 0) {
      errors.push(`${group} (${entry.id}): answer has no sentences`);
      return;
    }

    const sentenceCounts = sentences.map(countWords);
    const maxSentence = Math.max(...sentenceCounts);
    const avgSentence = words / sentences.length;

    if (avgSentence > 14) {
      errors.push(
        `${group} (${entry.id}): average sentence length is ${avgSentence.toFixed(1)} words (max 14)`
      );
    }
    if (maxSentence > 22) {
      errors.push(
        `${group} (${entry.id}): max sentence length is ${maxSentence} words (max 22)`
      );
    }
  });

  return errors;
}
