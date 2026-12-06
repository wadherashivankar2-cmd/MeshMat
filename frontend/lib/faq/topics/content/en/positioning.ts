import { TOPIC_REVIEW_STATUS, type TopicEntry } from "../../schema";

export const entries: TopicEntry[] = [
  {
    id: "positioning-with-ball",
    topicId: "positioning",
    question: "Where should you stand when your team has the ball?",
    answer:
      "Move into a clear passing lane where the ball carrier can see you without turning through a defender. Standing directly behind an opponent hides you from play. For example, drift two steps wider from a center back's shadow. Good angles give your teammate an easy outlet.",
    tags: ["positioning", "possession", "angle", "lane", "support"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "positioning-between-defenders",
    topicId: "positioning",
    question: "How do you find space between defenders?",
    answer:
      "Sit in the pocket between midfielders and center backs rather than standing right on a marker. Check both shoulders so you know who might step toward you. For example, pause behind a midfield line while play moves wide. You arrive in space just as the pass opens.",
    tags: ["positioning", "space", "pockets", "between lines", "movement"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "positioning-goal-side",
    topicId: "positioning",
    question: "Why should you stay between the ball and your goal?",
    answer:
      "Staying goal-side blocks the direct path to your net and slows any forward run. Once an attacker gets behind you, recovery becomes much harder. For example, tuck inside your winger when the ball shifts to the far flank. Always protect the middle lane first.",
    tags: ["positioning", "goal side", "defending", "recovery", "cover"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "positioning-compact-shape",
    topicId: "positioning",
    question: "How do you stay compact when your team defends?",
    answer:
      "Slide across as a unit toward the ball side while keeping short gaps between lines. Leaving big spaces in the middle invites easy passes through your shape. For instance, narrow toward the center circle when opponents build down the far wing. Move together as the ball travels.",
    tags: ["positioning", "compact", "shape", "defending", "unit"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "positioning-when-to-leave",
    topicId: "positioning",
    question: "When should you leave your position to help elsewhere?",
    answer:
      "Step out only when you can win the ball cleanly or cover a teammate who just got beaten. Chasing the ball blindly opens a gap behind you. For example, shift across to double a winger while a midfielder drops into your spot. Check that someone covers your space.",
    tags: ["positioning", "cover", "balance", "rotation", "discipline"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "positioning-transition-loss",
    topicId: "positioning",
    question: "How should you adjust right when your team loses the ball?",
    answer:
      "Either press the ball carrier within two steps or sprint back to protect central space. Freezing for even one second gives opponents time to look up and play forward. For example, drop straight toward your penalty spot if you are behind the ball. Fast reactions stop counters.",
    tags: ["positioning", "transition", "counter", "recovery", "shape"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
];
