import type { FaqEntry } from "../../types";
import { OTHERS_ENTRY, SHARED_IMPROVE_ENTRIES } from "./shared";

export const entries: FaqEntry[] = [
  {
    id: "am-half-space-pocket",
    kind: "position",
    question: "Why is standing between fullback and center-back so effective?",
    answer:
      "Neither defender knows who should step out to mark you in that channel. If the fullback tucks in, your winger gets space wide. For example, wait in that seam so the center-back hesitates before your midfielder slips a pass through.",
  },
  {
    id: "am-turn-or-layoff",
    kind: "position",
    question: "How do you decide between turning and playing a first-time layoff?",
    answer:
      "Check over your shoulder just before the pass reaches your feet. Turn if you have two yards of space, or lay it off first-time if a defender touches your back. For example, cushion a bounce pass to an arriving midfielder facing goal.",
  },
  {
    id: "am-weight-through-ball",
    kind: "position",
    question: "How do you time a through-ball for a sprinting striker?",
    answer:
      "Release the pass the moment your striker bends their run across the last defender. Too early forces them wide, while too late catches them offside. For example, roll the ball into the channel just as your forward accelerates past the center-back.",
  },
  {
    id: "am-press-from-behind",
    kind: "position",
    question: "How should you press the opponent's deep midfielder?",
    answer:
      "Curve your run from their blind side so your body blocks the forward pass. Force them to turn back toward their own defenders instead of facing upfield. For example, arc your sprint as their center-back passes to the holding midfielder.",
  },
  {
    id: "am-create-shot-edge",
    kind: "position",
    question: "How do you open space to shoot near the edge of the box?",
    answer:
      "Take a sharp touch sideways across the defender's body to clear your shooting lane. A quick shoulder drop often freezes a lunging center-back for a split second. For example, shift the ball onto your stronger foot and strike low past the block.",
  },
  SHARED_IMPROVE_ENTRIES[0],
  SHARED_IMPROVE_ENTRIES[1],
  {
    id: "am-role-to-wide",
    kind: "roles",
    question: "How do you adapt when drifting out to start on the wing?",
    answer:
      "Start wider near the touchline to stretch the defense before cutting inside onto your stronger foot. You will also track the opposing fullback more often when defending. For example, hold the line until your fullback overlaps, then dart into the pocket.",
  },
  {
    id: "am-role-to-st",
    kind: "roles",
    question: "What changes when you push up to lead the line as a striker?",
    answer:
      "You stay higher against the center-backs instead of dropping into midfield pockets. Your runs stretch the back line and attack crosses inside the box. For example, pin the nearest defender on the shoulder and dart across the near post.",
  },
  OTHERS_ENTRY,
];
