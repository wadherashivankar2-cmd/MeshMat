import { TOPIC_REVIEW_STATUS, type TopicEntry } from "../../schema";

export const entries: TopicEntry[] = [
  {
    id: "transitions-first-pass-forward",
    topicId: "transitions",
    question: "Why look forward first as soon as your team wins the ball?",
    answer:
      "Opponents are most disorganized in the first three seconds after losing possession. Scanning early lets you spot runners attacking open gaps before defenders recover. Play forward into space if clear, or secure the ball safely if blocked. Speed of thought creates chances.",
    tags: ["transitions", "counter-attack", "forward", "break"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "transitions-diagonal-sprint-lanes",
    topicId: "transitions",
    question: "Where should forwards run during a fast counter-attack?",
    answer:
      "Make diagonal runs across center-backs toward the open channels instead of straight central sprints. Stretching the back line horizontally opens passing lanes between defenders. Time your sprint to stay just behind the ball line until release. Width breaks retreating blocks.",
    tags: ["transitions", "counter-attack", "runs", "channels"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "transitions-rest-defense-shape",
    topicId: "transitions",
    question: "What is rest defense and why does it stop counters?",
    answer:
      "Rest defense means keeping two center-backs and a holding midfielder locked behind the ball while attacking. If possession breaks down, that triangle stops direct counter-attacks immediately. Stay goal-side of opponent strikers even during long spells of possession. Prevention beats desperate recovery sprints.",
    tags: ["transitions", "rest defense", "counter", "shape"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "transitions-security-pass-out",
    topicId: "transitions",
    question: "When should you play a safe sideways pass after winning the ball?",
    answer:
      "When two opponents surround you immediately after a tackle, play a crisp first-time pass out of pressure. Finding an unpressed teammate lets them launch the real counter-attack cleanly. Losing the ball right after winning it is the deadliest mistake. Secure first, then attack.",
    tags: ["transitions", "build-up", "security", "pressure"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "transitions-carry-into-space",
    topicId: "transitions",
    question: "When should a midfielder carry the ball on a break instead of passing?",
    answer:
      "Dribble forward aggressively whenever central grass opens in front of you on a turnover. Carrying the ball forces a defender to step out and leave a teammate unmarked. Release the pass the instant that defender commits toward you. Drive until drawn.",
    tags: ["transitions", "dribble", "counter-attack", "space"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "transitions-recovery-sprint-path",
    topicId: "transitions",
    question: "How should attackers react right after losing possession?",
    answer:
      "Press the ball carrier immediately for a few strides if within reach to block the forward pass. That small delay lets your midfielders and defenders sprint back into compact shape. Never stand still watching after a turnover. Instant reaction protects your goal.",
    tags: ["transitions", "counter-press", "recovery", "reaction"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "transitions-weak-side-switch",
    topicId: "transitions",
    question: "How do you exploit the weak side on a counter-attack?",
    answer:
      "Teams compress toward the ball when defending, leaving the far wing wide open. After drawing two defenders on one side, lift a diagonal pass across to the opposite winger. They receive with acres of turf to attack the box. Switch early to punish compact blocks.",
    tags: ["transitions", "switch", "weak side", "counter-attack"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
];
