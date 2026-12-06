import type { FaqEntry } from "../../types";
import { OTHERS_ENTRY, SHARED_IMPROVE_ENTRIES } from "./shared";

export const entries: FaqEntry[] = [
  {
    id: "wide-hug-touchline",
    kind: "position",
    question: "When should you stay wide on the touchline versus tucking in?",
    answer:
      "Stay on the touchline when play builds on the opposite side to stretch their back four. Tuck inside when your fullback overlaps into the space you vacate. For example, hug the chalk until the switch arrives, then attack your marker one-on-one.",
  },
  {
    id: "wide-beat-fullback",
    kind: "position",
    question: "How do you set up a fullback before accelerating past them?",
    answer:
      "Dribble slowly straight at their front foot to make them plant their weight. Then push the ball sharply past their weaker side in one burst. For example, drop your shoulder inside before knocking the ball down the outside toward the byline.",
  },
  {
    id: "wide-far-post-run",
    kind: "position",
    question: "Where should you run when the ball is crossed from the other wing?",
    answer:
      "Attack the back post outside the far center-back's shoulder as the cross leaves the passer's foot. Defenders usually watch the ball and lose track of wide runners. For example, time your diagonal run to meet a deep cross at the far corner.",
  },
  {
    id: "wide-cutback-choice",
    kind: "position",
    question: "When should you pull a low cutback instead of crossing high?",
    answer:
      "Pull a low cutback when defenders sprint toward goal and leave the penalty spot open. High crosses often favor tall center-backs inside the box. For example, look up near the byline and pass back to a midfielder.",
  },
  {
    id: "wide-track-fullback",
    kind: "position",
    question: "How far back should you follow an overlapping fullback?",
    answer:
      "Track their run all the way into your own defensive third whenever your fullback steps inside. Leaving them free creates an easy two-versus-one overload out wide. For example, sprint alongside their overlap until you pass them off or block the cross.",
  },
  SHARED_IMPROVE_ENTRIES[0],
  SHARED_IMPROVE_ENTRIES[1],
  {
    id: "wide-role-to-am",
    kind: "roles",
    question: "What changes when you drift inside as an attacking midfielder?",
    answer:
      "You receive more passes between the lines with defenders on all sides. Scan earlier before the ball arrives and combine quickly with your striker. For example, leave the touchline for your overlapping fullback and turn in the central pocket.",
  },
  {
    id: "wide-role-to-fb",
    kind: "roles",
    question: "How do you adjust when asked to drop into a wing-back role?",
    answer:
      "Start deeper in a back five when defending and cover the whole flank yourself. You still join attacks, but you must recover quickly when possession turns over. For example, tuck level with your center-backs as the ball moves to the opposite side.",
  },
  OTHERS_ENTRY,
];
