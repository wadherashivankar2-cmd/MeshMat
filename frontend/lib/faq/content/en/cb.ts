import type { FaqEntry } from "../../types";
import { OTHERS_ENTRY, SHARED_IMPROVE_ENTRIES } from "./shared";

export const entries: FaqEntry[] = [
  {
    id: "cb-body-shape-wide",
    kind: "position",
    question: "How should you angle your body when defending a striker?",
    answer:
      "Turn side-on so you see both the ball and the striker. Point your front foot toward the touchline. That steers play away from goal. For example, if a forward wants to cut inside, show them toward the sideline instead.",
  },
  {
    id: "cb-step-or-drop",
    kind: "position",
    question: "When should you step up instead of dropping off?",
    answer:
      "Step toward the ball when the passer looks down or takes a heavy touch. Drop back when they have time and space. For example, a free midfielder can lift their head and pass long. Sprint back early to protect the space behind you.",
  },
  {
    id: "cb-split-under-press",
    kind: "position",
    question: "Where should you stand when your goalkeeper has the ball?",
    answer:
      "Split wide near the corners of your penalty box. Keep your hips open toward midfield so you see the pitch. For example, a striker may press your keeper. Drop slightly deeper to offer a safe short pass.",
  },
  {
    id: "cb-cover-partner",
    kind: "position",
    question: "How do you cover your center-back partner in duels?",
    answer:
      "Never jump for the same ball as your partner. When they step out to challenge, tuck five yards behind them. Hold a diagonal cover angle. For example, if a forward wins a flick-on, you can sweep up the loose ball.",
  },
  {
    id: "cb-break-first-line",
    kind: "position",
    question: "How can you break the first pressing line with a pass?",
    answer:
      "Dribble forward a few steps to draw an opponent out of their lane. Wait until a striker commits to you. Then punch a firm pass into your midfielder's feet. For example, two slow steps forward often open a clear central lane.",
  },
  SHARED_IMPROVE_ENTRIES[0],
  SHARED_IMPROVE_ENTRIES[1],
  {
    id: "cb-role-to-fb",
    kind: "roles",
    question: "How do you adjust when asked to play fullback?",
    answer:
      "Use the touchline as an extra defender. Push higher when the ball is on the opposite wing. You will defend more one-on-one duels in wide space. For example, stay inside your winger's shoulder at first, then close down as the ball travels.",
  },
  {
    id: "cb-role-to-dm",
    kind: "roles",
    question: "What changes when you step up into defensive midfield?",
    answer:
      "Danger now comes from behind you as well as in front, so scan constantly before receiving. Play quicker one-touch or two-touch passes to keep the ball moving. For example, check both shoulders before asking for a pass from your center-backs.",
  },
  OTHERS_ENTRY,
];
