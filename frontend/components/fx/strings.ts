export const FX_STRINGS = {
  flipCard: {
    flipToBack: "Show extra positions",
    flipToFront: "Show player summary",
    flipAriaLabel: (name: string, isFlipped: boolean) =>
      isFlipped ? `Show front of card for ${name}` : `Flip card for ${name} to see extra positions`,
    canAlsoPlayLabel: "Also plays",
    noExtraPositions: "No extra positions set",
    primaryPositionLabel: "Primary",
    flipHint: "Flip for details",
    flipHintKey: "meshmat:fx:flip-hint-seen",
  },
  explodedView: {
    toggleLabel: "Exploded view",
    toggleAriaLabel: "Toggle exploded layer view",
    layerPrefix: "Layer",
    railHeading: "Graph Layers",
    demoSessionKey: "meshmat:fx:exploded-demo-seen",
  },
  blueprintReveal: {
    sessionKey: "meshmat:fx:blueprint-seen",
  },
} as const;
