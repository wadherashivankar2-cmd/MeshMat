import type { FaqEntry } from "../../types";
import { OTHERS_ENTRY, SHARED_IMPROVE_ENTRIES } from "./shared";

export const entries: FaqEntry[] = [
  {
    id: "fb-overlap-timing",
    kind: "position",
    question: "When should you overlap instead of holding back?",
    answer:
      "Overlap when your winger tucks inside and drags the opposing fullback with them. That run opens the touchline without crowding your teammate. For example, sprint past on the outside as your winger cuts onto their stronger foot near the box.",
  },
  {
    id: "fb-defend-back-post",
    kind: "position",
    question: "Where should you stand when a cross comes from the far side?",
    answer:
      "Tuck inside toward the near edge of your six-yard box, level with your center-backs. You can then see both the ball and any runner. For example, drop inside the back post to clear a diagonal cross.",
  },
  {
    id: "fb-receive-on-touchline",
    kind: "position",
    question: "How do you open your body when receiving near the touchline?",
    answer:
      "Check your shoulder early and let the ball roll across to your far foot. An open stance lets you see the winger ahead and the midfielder inside. For example, receive a pass from your center-back on your front foot to play forward.",
  },
  {
    id: "fb-show-winger-outside",
    kind: "position",
    question: "When do you show a fast winger outside versus inside?",
    answer:
      "Usually steer a pacey winger toward the touchline if you have cover behind you. Show them inside only when your holding midfielder blocks the central lane. For example, angle your hips toward the line near the corner flag to trap them.",
  },
  {
    id: "fb-recover-after-loss",
    kind: "position",
    question: "Which path should you sprint back on after losing the ball?",
    answer:
      "Sprint straight toward your own goal post rather than chasing the ball carrier's back. A direct recovery line lets you get goal-side before the pass arrives. For example, race back inside the channel to block a diagonal run into the box.",
  },
  SHARED_IMPROVE_ENTRIES[0],
  SHARED_IMPROVE_ENTRIES[1],
  {
    id: "fb-role-to-cb",
    kind: "roles",
    question: "How do you adjust when tucking inside as a third center-back?",
    answer:
      "Stay narrower beside your center-backs in build-up and resist overlapping too early. Your main job becomes stopping counters down the middle and switching play cleanly. For example, hold your spot near the half-space while the opposite fullback pushes high.",
  },
  {
    id: "fb-role-to-wide",
    kind: "roles",
    question: "What changes when you push up as a wing-back or winger?",
    answer:
      "You start higher up the touchline to provide width in attack. With three defenders behind you, you can attack the back post. For example, arrive at the far corner when play builds down the opposite flank.",
  },
  OTHERS_ENTRY,
];
