import type { FaqEntry } from "../../types";
import { OTHERS_ENTRY, SHARED_IMPROVE_ENTRIES } from "./shared";

export const entries: FaqEntry[] = [
  {
    id: "dm-escape-cover-shadow",
    kind: "position",
    question: "How do you get free when a striker blocks your passing lane?",
    answer: "Coming soon.",
  },
  {
    id: "dm-screen-center-backs",
    kind: "position",
    question: "How do you block passes into the opponent's striker?",
    answer: "Coming soon.",
  },
  {
    id: "dm-switch-play",
    kind: "position",
    question: "When should you switch play to the quiet side of the pitch?",
    answer: "Coming soon.",
  },
  {
    id: "dm-counter-press-delay",
    kind: "position",
    question: "Should you win the ball or delay when possession flips?",
    answer: "Coming soon.",
  },
  {
    id: "dm-half-turn-receive",
    kind: "position",
    question: "How do you turn forward cleanly under tight midfield pressure?",
    answer: "Coming soon.",
  },
  SHARED_IMPROVE_ENTRIES[0],
  SHARED_IMPROVE_ENTRIES[1],
  {
    id: "dm-role-to-cb",
    kind: "roles",
    question: "When should you drop between your center-backs to build up?",
    answer: "Coming soon.",
  },
  {
    id: "dm-role-to-cm",
    kind: "roles",
    question: "What changes when you push forward as a box-to-box midfielder?",
    answer: "Coming soon.",
  },
  OTHERS_ENTRY,
];
