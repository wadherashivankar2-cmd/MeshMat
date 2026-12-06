import type { FaqGroup } from "../types";
import {
  isFilledTopic,
  POSITION_STARTING_TOPICS,
  TOPIC_IDS,
  type TopicId,
} from "./schema";

export function getVisibleTopicIds(
  topicIds: readonly TopicId[] = TOPIC_IDS,
  isFilled: (id: TopicId) => boolean = isFilledTopic
): TopicId[] {
  return topicIds.filter(isFilled);
}

export function getVisibleStartingTopics(
  group: FaqGroup,
  startingMap: Record<FaqGroup, readonly TopicId[]> = POSITION_STARTING_TOPICS,
  isFilled: (id: TopicId) => boolean = isFilledTopic
): TopicId[] {
  return (startingMap[group] ?? []).filter(isFilled);
}
