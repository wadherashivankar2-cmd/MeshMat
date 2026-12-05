import type { FaqEntry } from "../../types";
import { OTHERS_ENTRY, SHARED_IMPROVE_ENTRIES } from "./shared";

export const entries: FaqEntry[] = [
  {
    id: "cm-find-pockets",
    kind: "position",
    question: "Where should you stand to receive between midfield and defense?",
    answer: "Coming soon.",
  },
  {
    id: "cm-arrive-in-box",
    kind: "position",
    question: "When should you make a late run into the penalty area?",
    answer: "Coming soon.",
  },
  {
    id: "cm-support-angles",
    kind: "position",
    question: "How far should you stay from the teammate on the ball?",
    answer: "Coming soon.",
  },
  {
    id: "cm-press-trigger",
    kind: "position",
    question: "Which pass signals you to jump out and press?",
    answer: "Coming soon.",
  },
  {
    id: "cm-one-two-tempo",
    kind: "position",
    question: "When should you play a quick one-touch pass versus dribbling?",
    answer: "Coming soon.",
  },
  SHARED_IMPROVE_ENTRIES[0],
  SHARED_IMPROVE_ENTRIES[1],
  {
    id: "cm-role-to-dm",
    kind: "roles",
    question: "How do you adjust when asked to sit deeper as the anchor?",
    answer: "Coming soon.",
  },
  {
    id: "cm-role-to-am",
    kind: "roles",
    question: "What changes when you play higher as an attacking midfielder?",
    answer: "Coming soon.",
  },
  OTHERS_ENTRY,
];
