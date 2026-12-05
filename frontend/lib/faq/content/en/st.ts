import type { FaqEntry } from "../../types";
import { OTHERS_ENTRY, SHARED_IMPROVE_ENTRIES } from "./shared";

export const entries: FaqEntry[] = [
  {
    id: "st-blind-side-runs",
    kind: "position",
    question: "How do you time runs behind a high defensive line?",
    answer:
      "Wait on the defender's blind side, the shoulder away from the ball. Hold your run until your passer looks up. Curve your path so you stay onside. For example, jog across the line, then sprint as your midfielder's foot swings back.",
  },
  {
    id: "st-pin-and-hold",
    kind: "position",
    question: "How should you hold up the ball with a defender behind you?",
    answer:
      "Feel the defender with one arm and bend your knees for balance. Let the ball roll across your body instead of stopping it dead. That keeps you moving. For example, shield the ball for two seconds so wingers can sprint past.",
  },
  {
    id: "st-box-movement",
    kind: "position",
    question: "Where should you move when a winger prepares to cross?",
    answer:
      "Attack space defenders cannot watch at the same time as the ball. Make a short check toward the near post. Then peel off behind the center-back's shoulder. For example, one sharp step forward often leaves you free near the penalty spot.",
  },
  {
    id: "st-lead-the-press",
    kind: "position",
    question: "How do you angle your press against two center-backs?",
    answer:
      "Run in a curve so your shadow blocks the pass to the other center-back. Force the ball toward one touchline. Your teammates can trap it there. For example, curve toward the right center-back to cut off the switch left.",
  },
  {
    id: "st-first-time-finish",
    kind: "position",
    question: "When should you shoot first time instead of taking a touch?",
    answer:
      "Shoot first time when defenders close fast or the keeper is still moving. A quick, low strike beats a slow shot every time. Do not wait for a perfect bounce. For example, guide a cutback low toward the far corner.",
  },
  SHARED_IMPROVE_ENTRIES[0],
  SHARED_IMPROVE_ENTRIES[1],
  {
    id: "st-role-to-wide",
    kind: "roles",
    question: "What changes when you drift out to play as a winger?",
    answer:
      "You receive wider with more space ahead. You must also track the opposing fullback when possession flips. Stay high and wide when your team builds opposite you. For example, hold the touchline until the switch arrives, then drive inside.",
  },
  {
    id: "st-role-to-am",
    kind: "roles",
    question: "How do you adapt when dropping into attacking midfield?",
    answer:
      "Look for pockets between the opponent's midfield and back four instead of staying on the last line. Turn quickly on the half-turn, which means facing sideways as you receive. For example, receive between two markers and slide a through-ball to your striker.",
  },
  OTHERS_ENTRY,
];
