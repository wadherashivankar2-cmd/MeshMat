import type { FaqEntry } from "../../types";
import { OTHERS_ENTRY, SHARED_IMPROVE_ENTRIES } from "./shared";

export const entries: FaqEntry[] = [
  {
    id: "dm-escape-cover-shadow",
    kind: "position",
    question: "How do you get free when a striker blocks your passing lane?",
    answer:
      "Move two or three yards sideways out of the striker's shadow instead of standing still. Small lateral steps create a clear angle for your center-back. For example, drift just outside the pressing forward's shoulder so your defender can pass into your feet.",
  },
  {
    id: "dm-screen-center-backs",
    kind: "position",
    question: "How do you block passes into the opponent's striker?",
    answer:
      "Hold the central lane in front of your center-backs and watch the passer's hips. Stepping out too far leaves space behind you. For example, shift two steps across as a midfielder prepares to pass forward.",
  },
  {
    id: "dm-switch-play",
    kind: "position",
    question: "When should you switch play to the quiet side of the pitch?",
    answer:
      "Switch when opponents crowd the ball side and your opposite fullback stands in space. Moving the ball quickly forces their midfield to run across. For example, take one touch out of your feet and loft a pass to your free winger.",
  },
  {
    id: "dm-counter-press-delay",
    kind: "position",
    question: "Should you win the ball or delay when possession flips?",
    answer:
      "Press immediately if you are within two steps and can win it cleanly. Otherwise, drop back a few yards to slow the counter until teammates recover. For example, jockey the ball carrier outside the box instead of diving in and missing.",
  },
  {
    id: "dm-half-turn-receive",
    kind: "position",
    question: "How do you turn forward cleanly under tight midfield pressure?",
    answer:
      "Scan over both shoulders before the ball arrives so you know where defenders stand. Receive on a half-turn with your back foot to protect the ball. For example, let a pass roll across your body and accelerate into space.",
  },
  SHARED_IMPROVE_ENTRIES[0],
  SHARED_IMPROVE_ENTRIES[1],
  {
    id: "dm-role-to-cb",
    kind: "roles",
    question: "When should you drop between your center-backs to build up?",
    answer:
      "Drop between them when two opposing strikers press your back line evenly. Splitting the defenders wider creates a three-versus-two advantage from the back. For example, sink between your center-backs so your fullbacks can push higher up the touchlines.",
  },
  {
    id: "dm-role-to-cm",
    kind: "roles",
    question: "What changes when you push forward as a box-to-box midfielder?",
    answer:
      "You join attacks higher up the pitch and press nearer the opponent's midfielders. Because another teammate anchors behind you, you can support the striker more often. For example, follow a wide attack to the edge of the box for a cutback.",
  },
  OTHERS_ENTRY,
];
