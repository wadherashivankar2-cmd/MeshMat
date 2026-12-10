import { TOPIC_REVIEW_STATUS, type TopicEntry } from "../../schema";

export const entries: TopicEntry[] = [
  {
    id: "pressing-triggers",
    topicId: "pressing",
    question: "What signals a good moment to start pressing?",
    answer:
      "Trigger a collective press on slow square passes, poor heavy touches, or a pass to a fullback facing their own corner. Every teammate must step up together on that cue. Never sprint alone while teammates stay deep. Shared timing traps the ball carrier.",
    tags: ["pressing", "trigger", "cue", "team"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "pressing-curved-run",
    topicId: "pressing",
    question: "Why curve your run when pressing a center back?",
    answer:
      "Curving your approach places your body between the ball and the nearest central midfielder. That cover shadow blocks the easy forward pass while you close down space. Force the defender toward one touchline instead of letting them switch. Angle determines where the play goes.",
    tags: ["pressing", "angle", "cover shadow", "run"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "pressing-touchline-trap",
    topicId: "pressing",
    question: "How do you trap an opponent near the touchline?",
    answer:
      "Use the sideline as an extra defender by closing down from an inside-out angle. Your midfielder blocks the inside pass while your fullback steps tight behind. Leave only backward options or a contested clearance. Lock the cage before diving in.",
    tags: ["pressing", "trap", "touchline", "compact"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "pressing-when-to-drop-off",
    topicId: "pressing",
    question: "When should your team stop pressing and drop off?",
    answer:
      "Drop back immediately if the opponent breaks your first line with a clean pass and faces forward. Staying high without ball pressure exposes huge space behind your back four. Sprint back toward your defensive block until compact again. Reset the shape before pressing.",
    tags: ["pressing", "drop off", "shape", "energy"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "pressing-back-pass-cue",
    topicId: "pressing",
    question: "How do you press a goalkeeper on a back-pass?",
    answer:
      "Sprint at an arc toward the goalkeeper's stronger foot while cutting off the short center-back lane. Force them to rush a weak-foot clearance under pressure. Keep your midfielders pushed up to win the second ball. Never run straight at the keeper.",
    tags: ["pressing", "goalkeeper", "back pass", "sprint"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "pressing-support-behind",
    topicId: "pressing",
    question: "How does midfield support the front press?",
    answer:
      "Midfielders push up tight behind the forwards to eliminate central gaps between lines. Each midfielder marks or screens a passing lane behind the striker. If the front line presses high, the back line must step up too. Compactness keeps the press alive.",
    tags: ["pressing", "midfield", "compact", "support"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "pressing-counter-press-six-seconds",
    topicId: "pressing",
    question: "How do you apply a six-second counter-press after losing the ball?",
    answer:
      "The two closest players swarm the ball carrier immediately while teammates cut nearby escape lanes. You often regain possession before the opponent lifts their head. If they escape after six seconds, recover rapidly into your compact mid-block. Intensity and discipline work together.",
    tags: ["pressing", "counter-press", "turnover", "transition"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
];
