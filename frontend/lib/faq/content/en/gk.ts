import type { FaqEntry } from "../../types";
import { OTHERS_ENTRY, SHARED_IMPROVE_ENTRIES } from "./shared";

export const entries: FaqEntry[] = [
  {
    id: "gk-starting-position",
    kind: "position",
    question: "How far off your goal line should you stand in possession?",
    answer: "Coming soon.",
  },
  {
    id: "gk-first-pass-under-press",
    kind: "position",
    question: "Where should you pass first when two forwards press you?",
    answer: "Coming soon.",
  },
  {
    id: "gk-claim-or-stay-cross",
    kind: "position",
    question: "When should you come to claim a high cross?",
    answer: "Coming soon.",
  },
  {
    id: "gk-organize-back-line",
    kind: "position",
    question: "What short calls help your defenders shift together?",
    answer: "Coming soon.",
  },
  {
    id: "gk-one-v-one-angle",
    kind: "position",
    question: "How do you close the angle in a one-on-one duel?",
    answer: "Coming soon.",
  },
  SHARED_IMPROVE_ENTRIES[0],
  SHARED_IMPROVE_ENTRIES[1],
  {
    id: "gk-role-sweeper",
    kind: "roles",
    question: "What changes when your team plays a very high back line?",
    answer: "Coming soon.",
  },
  {
    id: "gk-role-long-distribution",
    kind: "roles",
    question: "How do you pick targets when asked to kick long early?",
    answer: "Coming soon.",
  },
  OTHERS_ENTRY,
];
