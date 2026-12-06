import { TOPIC_REVIEW_STATUS, type TopicEntry } from "../../schema";

export const entries: TopicEntry[] = [
  {
    id: "passing-choose-right-pass",
    topicId: "passing",
    question: "How do you choose the right pass quickly?",
    answer:
      "Scan your teammates before the ball arrives so you already have a first and second option. Pick the pass that moves play forward without risking an easy turnover. For example, bounce a simple ball inside if a winger is tightly marked. Fast choices come from early looks.",
    tags: ["passing", "pass", "vision", "decision", "options"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "passing-weight-of-pass",
    topicId: "passing",
    question: "How hard should you hit a pass?",
    answer:
      "Hit the ball firmly enough to beat nearby defenders without bouncing off your teammate's foot. A soft pass invites interceptions, while a wild strike ruins their next touch. For instance, punch a firm ground pass across midfield on wet turf. Match your pace to the distance.",
    tags: ["passing", "pass", "weight", "pace", "accuracy"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "passing-disguise",
    topicId: "passing",
    question: "How do you disguise a pass from defenders?",
    answer:
      "Keep your hips and eyes pointed one way until the last moment before you strike. Defenders often jump the lane they see your shoulders facing. For example, look wide toward the touchline, then wrap your foot inside to find a midfielder. Small hip turns open tight lanes.",
    tags: ["passing", "pass", "disguise", "deception", "lane"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "passing-short-or-long",
    topicId: "passing",
    question: "When should you play short instead of going long?",
    answer:
      "Play short when teammates offer safe angles to pull opponents out of shape. Go long when defenders press high and leave open grass behind them. For instance, clip a ball over a high line when your striker sprints early. Read the space the opponent gives you.",
    tags: ["passing", "short pass", "long pass", "switch", "build-up"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "passing-into-stride",
    topicId: "passing",
    question: "How do you pass into a teammate's stride?",
    answer:
      "Aim slightly ahead of your runner so they can meet the ball without slowing down. Passing behind them forces a stop and lets defenders recover. For example, lead a fullback toward the corner flag with a gentle curl. Let the ball arrive right in their path.",
    tags: ["passing", "pass", "stride", "through ball", "timing"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "passing-recover-after-error",
    topicId: "passing",
    question: "How do you bounce back after a bad pass?",
    answer:
      "React right away to press or block the lane instead of dropping your head. Every player misplaces passes, and your next action helps the team most. For example, sprint three steps to close the ball carrier after a loose pass. Then ask for the ball again.",
    tags: ["passing", "mistake", "confidence", "reset", "mindset"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
];
