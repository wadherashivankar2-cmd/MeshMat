import { TOPIC_REVIEW_STATUS, type TopicEntry } from "../../schema";

export const entries: TopicEntry[] = [
  {
    id: "defending-track-back-angle",
    topicId: "defending",
    question: "What angle should you take when tracking back?",
    answer:
      "Sprint back on a diagonal goal-side line toward your own penalty spot rather than chasing the ball directly. Getting goal-side protects the dangerous central corridor first. Delay the attacker until your midfield recovers. Never get dragged wide out of position.",
    tags: ["defending", "tracking", "angle", "recovery"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "defending-hold-offside-line",
    topicId: "defending",
    question: "How do defenders hold a clean line together?",
    answer:
      "Keep all four defenders level with the center-back closest to the ball. Step up together on backward passes and drop early when the passer has time to loft a long ball. Constant short calls keep everyone synchronized. Watch the ball, not only your marker.",
    tags: ["defending", "line", "shape", "communication"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "defending-crosses-box",
    topicId: "defending",
    question: "How should you mark inside the box on a cross?",
    answer:
      "Stand goal-side and slightly inside your attacker so you see both the ball and your opponent. Keep an arm lightly touching their hip to track blind-side runs. Attack the cross early rather than waiting flat-footed. Clear high and wide away from danger.",
    tags: ["defending", "cross", "marking", "box"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "defending-cover-center-back",
    topicId: "defending",
    question: "When should you drop behind your partner to cover?",
    answer:
      "Drop a few yards deeper whenever your defensive partner steps out to press a striker. That diagonal cover closes the space behind them if the forward flicks the ball past. Communicate clearly so your partner knows you have their back. Balance beats flat lines.",
    tags: ["defending", "cover", "balance", "depth"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "defending-1v1-jockey-stance",
    topicId: "defending",
    question: "How do you jockey a fast winger in a 1v1 duel?",
    answer:
      "Stay side-on with knees bent on the balls of your feet, keeping arm's-length distance. Force the dribbler onto their weaker foot or toward the touchline. Avoid crossing your feet or lunging before they take a heavy touch. Patience forces attackers into mistakes.",
    tags: ["defending", "1v1", "jockey", "winger"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "defending-delay-two-v-one",
    topicId: "defending",
    question: "How do you defend a 2v1 counter-attack as the last defender?",
    answer:
      "Backpedal down the center line and hold between the ball carrier and the supporting runner. Fake a step toward the ball to force an early pass or slow their dribble. Never dive at the ball carrier and leave a tap-in. Buy precious seconds for teammates to recover.",
    tags: ["defending", "1v1", "counter", "delay"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "defending-shield-ball-out",
    topicId: "defending",
    question: "How do you shield the ball safely over the byline?",
    answer:
      "Step cleanly across the attacker's path with a low wide base and knees bent. Keep your arms tucked slightly for balance without swinging elbows. Stay close enough that you control the pace while letting the ball roll out. Never take your eyes off the ball.",
    tags: ["defending", "shielding", "byline", "balance"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
];
