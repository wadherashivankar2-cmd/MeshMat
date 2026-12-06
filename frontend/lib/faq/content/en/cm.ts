import type { FaqEntry } from "../../types";
import { OTHERS_ENTRY, SHARED_IMPROVE_ENTRIES } from "./shared";

export const entries: FaqEntry[] = [
  {
    id: "cm-find-pockets",
    kind: "position",
    question: "Where should you stand to receive between midfield and defense?",
    answer:
      "Hover in the gap between two opposing midfielders where neither wants to step out. Avoid standing directly behind a defender where your passer cannot see you. For example, slide into the half-space just behind their midfield line as your fullback looks inside.",
  },
  {
    id: "cm-arrive-in-box",
    kind: "position",
    question: "When should you make a late run into the penalty area?",
    answer:
      "Time your sprint as your winger or fullback prepares to cross from wide. Arriving a beat behind the striker often leaves defenders unaware of you. For example, hold near the penalty arc until the cross is pulled back toward the spot.",
  },
  {
    id: "cm-support-angles",
    kind: "position",
    question: "How far should you stay from the teammate on the ball?",
    answer:
      "Stay roughly ten to fifteen yards away so your pass stays short and safe. Standing too close brings your marker into the same space. For example, give a clear diagonal angle when your holding midfielder faces pressure near the center circle.",
  },
  {
    id: "cm-press-trigger",
    kind: "position",
    question: "Which pass signals you to jump out and press?",
    answer:
      "Jump forward on a slow backward pass, a bouncy ball, or a pass toward the touchline. Those moments limit the receiver's vision and options. For example, sprint at an opposing fullback the instant their center-back plays a sideways ball wide.",
  },
  {
    id: "cm-one-two-tempo",
    kind: "position",
    question: "When should you play a quick one-touch pass versus dribbling?",
    answer:
      "Play one-touch when a defender closes fast and a teammate is already free. Dribble forward only when open grass invites you to draw a marker. For example, bounce a first-time lay-off to your winger before two midfielders trap you.",
  },
  SHARED_IMPROVE_ENTRIES[0],
  SHARED_IMPROVE_ENTRIES[1],
  {
    id: "cm-role-to-dm",
    kind: "roles",
    question: "How do you adjust when asked to sit deeper as the anchor?",
    answer:
      "Prioritize balance behind the ball over late runs into the penalty area. Stay connected to your center-backs so counters cannot slice through the middle. For example, hold near the center circle to recycle possession while your other midfielders push forward.",
  },
  {
    id: "cm-role-to-am",
    kind: "roles",
    question: "What changes when you play higher as an attacking midfielder?",
    answer:
      "You spend more time between the opponent's midfield and back four looking to turn. Focus on final passes, combinations around the box, and pressing their deep playmaker. For example, drift behind their holding midfielder as your striker pins the center-backs.",
  },
  OTHERS_ENTRY,
];
