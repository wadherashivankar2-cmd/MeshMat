import { resolveFaqLocaleCode } from "../loader";
import {
  FILLED_TOPIC_IDS,
  type PartialTopicLocaleMap,
  type TopicEntry,
  type TopicId,
} from "./schema";

const EN_TOPIC_LOADERS: Record<TopicId, () => Promise<TopicEntry[]>> = {
  aerial: () => import("./content/en/aerial").then((m) => m.entries),
  passing: () => import("./content/en/passing").then((m) => m.entries),
  defending: () => import("./content/en/defending").then((m) => m.entries),
  attacking: () => import("./content/en/attacking").then((m) => m.entries),
  "ball-winning": () => import("./content/en/ball-winning").then((m) => m.entries),
  positioning: () => import("./content/en/positioning").then((m) => m.entries),
  "first-touch": () => import("./content/en/first-touch").then((m) => m.entries),
  dribbling: () => import("./content/en/dribbling").then((m) => m.entries),
  shooting: () => import("./content/en/shooting").then((m) => m.entries),
  pressing: () => import("./content/en/pressing").then((m) => m.entries),
  transitions: () => import("./content/en/transitions").then((m) => m.entries),
  "set-pieces": () => import("./content/en/set-pieces").then((m) => m.entries),
  communication: () => import("./content/en/communication").then((m) => m.entries),
  "decision-making": () => import("./content/en/decision-making").then((m) => m.entries),
};

const LOCALE_TOPIC_LOADERS: Record<
  string,
  Partial<Record<TopicId, () => Promise<PartialTopicLocaleMap>>>
> = {};

export function mergeLocaleTopicEntries(
  enEntries: readonly TopicEntry[],
  localeOverrides?: PartialTopicLocaleMap | null
): TopicEntry[] {
  if (!localeOverrides) return [...enEntries];

  return enEntries.map((enEntry) => {
    const override = localeOverrides[enEntry.id];
    if (!override) return enEntry;

    const question =
      typeof override.question === "string" && override.question.trim().length > 0
        ? override.question
        : enEntry.question;

    const answer =
      typeof override.answer === "string" && override.answer.trim().length > 0
        ? override.answer
        : enEntry.answer;

    return {
      ...enEntry,
      question,
      answer,
    };
  });
}

export async function loadTopicEntries(
  topicId: TopicId,
  locale?: string | null
): Promise<TopicEntry[]> {
  const enLoader = EN_TOPIC_LOADERS[topicId];
  const enEntries = await enLoader();

  const code = resolveFaqLocaleCode(locale);
  if (code === "en") {
    return [...enEntries];
  }

  let overrides: PartialTopicLocaleMap | null = null;
  try {
    const localeLoader = LOCALE_TOPIC_LOADERS[code]?.[topicId];
    if (localeLoader) {
      overrides = await localeLoader();
    }
  } catch {
    overrides = null;
  }

  return mergeLocaleTopicEntries(enEntries, overrides);
}

let filledTopicsCache: { locale: string; entries: TopicEntry[] } | null = null;

export async function loadFilledTopicEntries(
  locale?: string | null
): Promise<TopicEntry[]> {
  const code = resolveFaqLocaleCode(locale);
  if (filledTopicsCache && filledTopicsCache.locale === code) {
    return filledTopicsCache.entries;
  }

  const groups = await Promise.all(
    FILLED_TOPIC_IDS.map((topicId) => loadTopicEntries(topicId, code))
  );
  const entries = groups.flat();
  filledTopicsCache = { locale: code, entries };
  return entries;
}

export function clearFilledTopicsCache(): void {
  filledTopicsCache = null;
}
