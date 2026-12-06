import type { TopicEntry, TopicId } from "./schema";

export const MAX_SEARCH_QUERY_CHARS = 100;
export const MAX_SEARCH_RESULTS = 8;
export const MAX_COACH_SUGGESTIONS = 3;
export const SUGGESTION_SCORE_THRESHOLD = 4;

export interface IndexedTopicItem {
  entry: TopicEntry;
  topicName: string;
  questionNorm: string;
  questionTokens: string[];
  tagsNorm: string[];
  topicNorm: string;
}

export interface TopicSearchResult {
  entry: TopicEntry;
  topicId: TopicId;
  topicName: string;
  score: number;
}

export function normalizeText(raw: string): string {
  return raw
    .slice(0, MAX_SEARCH_QUERY_CHARS)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

export function tokenizeSearchQuery(raw: string): string[] {
  const norm = normalizeText(raw);
  if (!norm) return [];
  return norm.split(/\s+/).filter((t) => t.length > 0);
}

export function buildTopicSearchIndex(
  entries: readonly TopicEntry[],
  topicNames: Partial<Record<TopicId, string>> = {}
): IndexedTopicItem[] {
  return entries.map((entry) => {
    const topicName = topicNames[entry.topicId] ?? entry.topicId;
    const questionNorm = normalizeText(entry.question);
    const questionTokens = questionNorm.split(/\s+/).filter(Boolean);
    const tagsNorm = entry.tags.map((tag) => normalizeText(tag));
    const topicNorm = normalizeText(topicName);

    return {
      entry,
      topicName,
      questionNorm,
      questionTokens,
      tagsNorm,
      topicNorm,
    };
  });
}

export function scoreIndexedItem(
  item: IndexedTopicItem,
  queryNorm: string,
  tokens: readonly string[]
): number {
  if (tokens.length === 0) return 0;

  let score = 0;

  // Exact or substring phrase match in question gets highest boost
  if (queryNorm.length >= 3 && item.questionNorm.includes(queryNorm)) {
    score += 12;
  }

  for (const token of tokens) {
    // 1. Question match (highest weight)
    if (item.questionTokens.some((qt) => qt === token)) {
      score += 10;
    } else if (item.questionNorm.includes(token)) {
      score += 7;
    }

    // 2. Tag match (medium weight)
    if (item.tagsNorm.some((tag) => tag === token)) {
      score += 6;
    } else if (item.tagsNorm.some((tag) => tag.includes(token))) {
      score += 4;
    }

    // 3. Topic name match (lowest weight)
    if (item.topicNorm.includes(token)) {
      score += 2;
    }
  }

  return score;
}

export function searchTopicIndex(
  index: readonly IndexedTopicItem[],
  rawQuery: string,
  options?: { limit?: number; minScore?: number }
): TopicSearchResult[] {
  const limit = options?.limit ?? MAX_SEARCH_RESULTS;
  const minScore = options?.minScore ?? 1;
  const queryNorm = normalizeText(rawQuery);
  const tokens = tokenizeSearchQuery(rawQuery);

  if (tokens.length === 0) return [];

  const results: TopicSearchResult[] = [];
  for (const item of index) {
    const score = scoreIndexedItem(item, queryNorm, tokens);
    if (score >= minScore) {
      results.push({
        entry: item.entry,
        topicId: item.entry.topicId,
        topicName: item.topicName,
        score,
      });
    }
  }

  results.sort((a, b) => b.score - a.score || a.entry.id.localeCompare(b.entry.id));
  return results.slice(0, limit);
}
