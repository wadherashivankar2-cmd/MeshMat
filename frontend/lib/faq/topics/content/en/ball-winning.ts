import { TOPIC_REVIEW_STATUS, type TopicEntry } from "../../schema";

export const entries: TopicEntry[] = [
  {
    id: "ball-winning-tackle-or-wait",
    topicId: "ball-winning",
    question: "When should you tackle and when should you wait?",
    answer:
      "Tackle when the attacker takes a heavy touch or looks down at the ball. Wait and jockey when they have close control and room to turn past you. For example, hold your line outside the box until a bounce pops loose. Patience forces mistakes without risking a foul.",
    tags: ["ball-winning", "tackle", "jockey", "patience", "timing"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "ball-winning-stay-on-feet",
    topicId: "ball-winning",
    question: "How do you stay on your feet in a tackle?",
    answer:
      "Keep your knees bent, weight on the balls of your feet, and poke the ball cleanly. Going to ground takes you out of the play if you miss. For instance, step across with your near foot as a winger cuts inside. Staying upright lets you recover right away.",
    tags: ["ball-winning", "tackle", "balance", "standing", "footwork"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "ball-winning-counter-press",
    topicId: "ball-winning",
    question: "How do you win the ball back right after losing it?",
    answer:
      "Sprint toward the player who just won it before they can lift their head. Nearby teammates should step onto short outlet passes at the same moment. For example, trap a defender near the touchline right after an awkward clearance. Quick pressure often wins possession high up.",
    tags: ["ball-winning", "counter-press", "pressing", "recovery", "trap"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "ball-winning-intercept-pass",
    topicId: "ball-winning",
    question: "How do you read a pass to intercept it?",
    answer:
      "Watch the passer's eyes and hip angle rather than staring only at the ball. Position yourself half a step off the lane so you can bait the pass, then pounce. For example, leave a narrow gap toward a striker, then step in as the ball travels. Timing beats raw speed.",
    tags: ["ball-winning", "interception", "reading", "anticipation", "lane"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "ball-winning-loose-duel",
    topicId: "ball-winning",
    question: "How do you win a loose ball duel fairly?",
    answer:
      "Arrive low and balanced, putting your shoulder beside the opponent as you reach the ball. Keep your ankle firm so your foot does not bounce away on contact. For instance, follow through firmly on a bouncing midfield ball. Commitment and balance keep you in control.",
    tags: ["ball-winning", "duel", "challenge", "loose ball", "strength"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "ball-winning-stop-dribbler",
    topicId: "ball-winning",
    question: "How do you stop a dribbler without diving in?",
    answer:
      "Angle your body side-on to show them toward the touchline or their weaker foot. Match their pace with short, quick steps while keeping an arm's length away. For example, guide a fast winger wide instead of lunging at their feint. Force them into crowded space.",
    tags: ["ball-winning", "dribbler", "1v1", "contain", "jockey"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
];
