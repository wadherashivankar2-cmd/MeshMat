export const LOADING_TIPS: readonly string[] = [
  "Triangles beat pace: always give the ball carrier two short passing angles.",
  "Scan your shoulders before the ball arrives, not after you touch it.",
  "Defend the middle first. Force attackers wide where the touchline helps you.",
  "A quiet backline concedes early. Call every runner crossing your zone.",
  "First touch decides the next three seconds. Cushion it away from pressure.",
  "When your winger drives inside, the fullback owns the overlap.",
  "Keep your lines compact: never leave a 25-yard gap between midfield and defence.",
  "Press as a trigger, not solo — jump together on a bad touch or back pass.",
  "Short corners and quick free kicks punish teams still arguing with the ref.",
  "The keeper sees the whole pitch. Trust their call to drop or step up.",
  "In 5v5 and 7v7, rotate constantly — standing still kills every passing lane.",
  "Switch the point of attack when one side gets crowded. Space lives on the far wing.",
];

let lastShownTipIndex = -1;

/**
 * Picks a non-repeating tip index across mounts and cycles.
 */
export function pickNextLoadingTipIndex(excludeIndex?: number): number {
  const count = LOADING_TIPS.length;
  if (count <= 1) return 0;
  const avoid = excludeIndex !== undefined && excludeIndex >= 0 ? excludeIndex : lastShownTipIndex;
  const candidates: number[] = [];
  for (let i = 0; i < count; i++) {
    if (i !== avoid) candidates.push(i);
  }
  const picked = candidates[Math.floor(Math.random() * candidates.length)] ?? 0;
  lastShownTipIndex = picked;
  return picked;
}
