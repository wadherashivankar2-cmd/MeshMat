import { TOPIC_REVIEW_STATUS, type TopicEntry } from "../../schema";

export const entries: TopicEntry[] = [
  {
    id: "set-pieces-corner-zonal-marking",
    topicId: "set-pieces",
    question: "How do you defend a zone on corner kicks?",
    answer:
      "Keep your shoulders open toward the corner taker so you see both flight and runners. Attack the ball at its highest point inside your assigned six-yard zone. Never stand flat-footed watching the kicker. Shout early if you are claiming the header.",
    tags: ["set-pieces", "corners", "zonal", "defending"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "set-pieces-attacking-corner-runs",
    topicId: "set-pieces",
    question: "How do you lose your marker on an attacking corner?",
    answer:
      "Start your movement away from the target space before accelerating sharply into the gap. Use a teammate's screen or curved run to create two yards of separation. Time your arrival just as the cross enters the penalty spot. Late runs beat static defenders.",
    tags: ["set-pieces", "corners", "attacking", "runs"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "set-pieces-free-kick-wall",
    topicId: "set-pieces",
    question: "How should defenders set up a free-kick wall?",
    answer:
      "Align the tallest players toward the near post and let the goalkeeper set the outside edge. Stay completely still with arms tucked tight against your chest until contact. Do not split apart or turn your back when the ball is struck. Watch the goalkeeper's call.",
    tags: ["set-pieces", "free kick", "wall", "goalkeeper"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "set-pieces-throw-in-movement",
    topicId: "set-pieces",
    question: "How do teammates create options for a quick throw-in?",
    answer:
      "Make two opposite movements: one player checks short toward the taker while another spins behind down the line. Wait until the thrower holds the ball overhead before darting into space. Moving too early drags defenders onto the receiver. Synchronize runs with the throw.",
    tags: ["set-pieces", "throw-in", "movement", "support"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "set-pieces-gk-starting-position",
    topicId: "set-pieces",
    question: "Where should a goalkeeper stand when the ball is wide?",
    answer:
      "Position yourself slightly off your line and toward the center of the goal frame to narrow the angle. Keep knees softly bent on the balls of your feet as the cross prepares. A higher starting spot lets you claim lofted deliveries early. Balance shot stopping with cross control.",
    tags: ["set-pieces", "goalkeeper", "positioning", "cross"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "set-pieces-gk-claim-or-stay",
    topicId: "set-pieces",
    question: "When should a goalkeeper come to claim a cross or stay?",
    answer:
      "Come decisively when the ball arcs into your six-yard box and your path is clear. Call Keeper loudly so defenders leave it and shield attackers away. If the ball dips outside the box through heavy traffic, hold your line and prepare to save. Hesitation is fatal.",
    tags: ["set-pieces", "goalkeeper", "cross", "claiming"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "set-pieces-gk-distribution-tempo",
    topicId: "set-pieces",
    question: "How should a goalkeeper decide between quick release and slowing play?",
    answer:
      "Look immediately upfield after every catch to spot an unmarked winger or striker breaking. Roll or throw quickly to launch a fast counter if space opens. If opponents are already organized or your team is tired, hold the ball calmly. Let your team breathe and reset.",
    tags: ["set-pieces", "goalkeeper", "distribution", "tempo"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
];
