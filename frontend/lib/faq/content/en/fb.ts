import type { FaqEntry } from "../../types";
import { OTHERS_ENTRY, SHARED_IMPROVE_ENTRIES } from "./shared";

export const entries: FaqEntry[] = [
  {
    id: "fb-overlap-timing",
    kind: "position",
    question: "When should you overlap instead of holding back?",
    answer: "Coming soon.",
  },
  {
    id: "fb-defend-back-post",
    kind: "position",
    question: "Where should you stand when a cross comes from the far side?",
    answer: "Coming soon.",
  },
  {
    id: "fb-receive-on-touchline",
    kind: "position",
    question: "How do you open your body when receiving near the touchline?",
    answer: "Coming soon.",
  },
  {
    id: "fb-show-winger-outside",
    kind: "position",
    question: "When do you show a fast winger outside versus inside?",
    answer: "Coming soon.",
  },
  {
    id: "fb-recover-after-loss",
    kind: "position",
    question: "Which path should you sprint back on after losing the ball?",
    answer: "Coming soon.",
  },
  SHARED_IMPROVE_ENTRIES[0],
  SHARED_IMPROVE_ENTRIES[1],
  {
    id: "fb-role-to-cb",
    kind: "roles",
    question: "How do you adjust when tucking inside as a third center-back?",
    answer: "Coming soon.",
  },
  {
    id: "fb-role-to-wide",
    kind: "roles",
    question: "What changes when you push up as a wing-back or winger?",
    answer: "Coming soon.",
  },
  OTHERS_ENTRY,
];
