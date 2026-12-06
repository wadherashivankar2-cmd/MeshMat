import type { FaqEntry } from "../../types";
import { OTHERS_ENTRY, SHARED_IMPROVE_ENTRIES } from "./shared";

export const entries: FaqEntry[] = [
  {
    id: "gk-starting-position",
    kind: "position",
    question: "How far off your goal line should you stand in possession?",
    answer:
      "Stand near the edge of your six-yard box or higher when your center-backs have the ball. This gives them an easy back-pass angle if pressed. For example, step toward the penalty spot when your defenders push near halfway.",
  },
  {
    id: "gk-first-pass-under-press",
    kind: "position",
    question: "Where should you pass first when two forwards press you?",
    answer:
      "Look for the spare fullback or deep midfielder outside the strikers' pressing shadow. Usually one wide defender stays free when two forwards sprint at you. For example, clip a firm pass to your right-back as both strikers close the middle.",
  },
  {
    id: "gk-claim-or-stay-cross",
    kind: "position",
    question: "When should you come to claim a high cross?",
    answer:
      "Come for high balls dropping inside your six-yard box when your path is clear. Stay on your line if a crowd blocks your run or the ball curls away. For example, call early and catch an in-swinging corner near the penalty spot.",
  },
  {
    id: "gk-organize-back-line",
    kind: "position",
    question: "What short calls help your defenders shift together?",
    answer:
      "Use two-word calls like step up, drop off, or shift left so defenders react together. Short, loud cues beat long sentences during fast play. For example, shout step up as soon as your defenders clear a cross out of the box.",
  },
  {
    id: "gk-one-v-one-angle",
    kind: "position",
    question: "How do you close the angle in a one-on-one duel?",
    answer:
      "Sprint out while the striker looks down, then set your feet before they shoot. Staying balanced lets you react to a feint or low finish. For example, narrow the near post, spread your arms, and wait until the touch slows.",
  },
  SHARED_IMPROVE_ENTRIES[0],
  SHARED_IMPROVE_ENTRIES[1],
  {
    id: "gk-role-sweeper",
    kind: "roles",
    question: "What changes when your team plays a very high back line?",
    answer:
      "You act as a sweeper behind your defenders, often starting near the edge of your box. Watch for direct passes over the top instead of only shots. For example, sprint out to clear a through-ball before a winger reaches it.",
  },
  {
    id: "gk-role-long-distribution",
    kind: "roles",
    question: "How do you pick targets when asked to kick long early?",
    answer:
      "Aim toward your strongest aerial forward or into the space behind high fullbacks. Kicking toward a touchline often limits danger if you lose the first duel. For example, drive a flat ball toward your striker drifting onto the weaker defender.",
  },
  OTHERS_ENTRY,
];
