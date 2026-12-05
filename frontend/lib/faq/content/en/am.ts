import type { FaqEntry } from "../../types";
import { OTHERS_ENTRY, SHARED_IMPROVE_ENTRIES } from "./shared";

export const entries: FaqEntry[] = [
  {
    id: "am-half-space-pocket",
    kind: "position",
    question: "Why is standing between fullback and center-back so effective?",
    answer: "Coming soon.",
  },
  {
    id: "am-turn-or-layoff",
    kind: "position",
    question: "How do you decide between turning and playing a first-time layoff?",
    answer: "Coming soon.",
  },
  {
    id: "am-weight-through-ball",
    kind: "position",
    question: "How do you time a through-ball for a sprinting striker?",
    answer: "Coming soon.",
  },
  {
    id: "am-press-from-behind",
    kind: "position",
    question: "How should you press the opponent's deep midfielder?",
    answer: "Coming soon.",
  },
  {
    id: "am-create-shot-edge",
    kind: "position",
    question: "How do you open space to shoot near the edge of the box?",
    answer: "Coming soon.",
  },
  SHARED_IMPROVE_ENTRIES[0],
  SHARED_IMPROVE_ENTRIES[1],
  {
    id: "am-role-to-wide",
    kind: "roles",
    question: "How do you adapt when drifting out to start on the wing?",
    answer: "Coming soon.",
  },
  {
    id: "am-role-to-st",
    kind: "roles",
    question: "What changes when you push up to lead the line as a striker?",
    answer: "Coming soon.",
  },
  OTHERS_ENTRY,
];
