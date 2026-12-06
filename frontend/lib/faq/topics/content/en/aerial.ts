import { TOPIC_REVIEW_STATUS, type TopicEntry } from "../../schema";

export const entries: TopicEntry[] = [
  {
    id: "aerial-timing-jump",
    topicId: "aerial",
    question: "How do you time your jump for a header?",
    answer:
      "Take one short step back before you spring so you meet the ball at peak height. Jumping too early makes you drop before it arrives. For example, wait until a corner kick starts dipping toward your zone. Time your leap to hit the ball while still rising.",
    tags: ["aerial", "header", "heading", "jump", "timing"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "aerial-contact-point",
    topicId: "aerial",
    question: "Where should the ball meet your head?",
    answer:
      "Strike the ball with your forehead, right near your hairline, keeping your eyes open. This flat area gives you power and clear direction. For instance, keep your neck firm as a cross arrives at chest height. Avoid letting the ball hit the top of your head.",
    tags: ["aerial", "header", "heading", "forehead", "contact"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "aerial-without-fouling",
    topicId: "aerial",
    question: "How do you win a header without giving away a foul?",
    answer:
      "Hold your ground early with a wide base instead of shoving an opponent in the back. Use your arms for balance, not to climb or push shoulders. For example, step across a striker before the ball arrives. Win the space first so your jump stays clean.",
    tags: ["aerial", "header", "heading", "foul", "duel"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "aerial-attack-or-wait",
    topicId: "aerial",
    question: "Should you attack the ball in the air or wait for it?",
    answer:
      "Usually attack the ball by moving toward it so you beat your marker to the spot. Waiting flat-footed lets an opponent run past and jump over you. For example, take two quick steps toward a lofted clearance. Only hold your spot if the ball sails deep.",
    tags: ["aerial", "header", "jump", "attack", "flight"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "aerial-clear-under-pressure",
    topicId: "aerial",
    question: "How do you head the ball clear under heavy pressure?",
    answer:
      "Aim for height and width toward the touchline rather than trying a risky short pass. Getting underneath the middle of the ball lifts it away from danger. For instance, direct a crowded box clearance wide toward the flank. Give your back line time to push up.",
    tags: ["aerial", "header", "heading", "clearance", "pressure"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "aerial-read-long-ball",
    topicId: "aerial",
    question: "How can you read where a long ball will drop?",
    answer:
      "Watch the kicker's foot and body lean before the ball even leaves the grass. That early clue tells you if the flight will be flat or high. For example, drop off a few paces when a goalkeeper leans back. Adjust your feet early while the ball climbs.",
    tags: ["aerial", "long ball", "flight", "jump", "reading"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
];
