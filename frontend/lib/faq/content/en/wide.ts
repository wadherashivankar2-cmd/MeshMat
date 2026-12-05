import type { FaqEntry } from "../../types";
import { OTHERS_ENTRY, SHARED_IMPROVE_ENTRIES } from "./shared";

export const entries: FaqEntry[] = [
  {
    id: "wide-hug-touchline",
    kind: "position",
    question: "When should you stay wide on the touchline versus tucking in?",
    answer: "Coming soon.",
  },
  {
    id: "wide-beat-fullback",
    kind: "position",
    question: "How do you set up a fullback before accelerating past them?",
    answer: "Coming soon.",
  },
  {
    id: "wide-far-post-run",
    kind: "position",
    question: "Where should you run when the ball is crossed from the other wing?",
    answer: "Coming soon.",
  },
  {
    id: "wide-cutback-choice",
    kind: "position",
    question: "When should you pull a low cutback instead of crossing high?",
    answer: "Coming soon.",
  },
  {
    id: "wide-track-fullback",
    kind: "position",
    question: "How far back should you follow an overlapping fullback?",
    answer: "Coming soon.",
  },
  SHARED_IMPROVE_ENTRIES[0],
  SHARED_IMPROVE_ENTRIES[1],
  {
    id: "wide-role-to-am",
    kind: "roles",
    question: "What changes when you drift inside as an attacking midfielder?",
    answer: "Coming soon.",
  },
  {
    id: "wide-role-to-fb",
    kind: "roles",
    question: "How do you adjust when asked to drop into a wing-back role?",
    answer: "Coming soon.",
  },
  OTHERS_ENTRY,
];
