import type { FaqEntry } from "../../types";

export const SHARED_IMPROVE_ENTRIES: readonly [FaqEntry, FaqEntry] = [
  {
    id: "improve-weak-foot",
    kind: "improve",
    question: "How can you trust your weaker foot under pressure?",
    answer:
      "Spend ten minutes before training passing against a wall with your weaker foot. Start two steps away and move back as your touch settles. For example, take your first touch across your body and pass before an imaginary marker arrives. Doing this daily builds calm habits when space shrinks in a match.",
  },
  {
    id: "improve-scan-before-ball",
    kind: "improve",
    question: "When should you check over your shoulder?",
    answer:
      "Check over your shoulder twice before the ball reaches you. Look once while a teammate shapes to pass, and once as the ball travels. For example, glance as the pass leaves your teammate's foot. If a defender steps tight behind you, play a quick layoff instead of turning.",
  },
];

export const OTHERS_ENTRY: FaqEntry = {
  id: "others-ask-coach",
  kind: "others",
  question: "Others: browse more topics",
  answer: "",
};
