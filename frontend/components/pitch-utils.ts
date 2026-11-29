"use client";

import { useEffect, useLayoutEffect, useState } from "react";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function useIsPortraitPitch(): boolean {
  const [isPortrait, setIsPortrait] = useState(false);

  useIsomorphicLayoutEffect(() => {
    const check = () => setIsPortrait(window.innerWidth < 640);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  return isPortrait;
}

export function toDisplayCoords(
  x: number,
  y: number,
  isPortrait: boolean
): { x: number; y: number } {
  if (!isPortrait) return { x, y };
  return { x: y, y: 100 - x };
}

export function toLogicalCoords(
  dx: number,
  dy: number,
  isPortrait: boolean
): { x: number; y: number } {
  if (!isPortrait) return { x: dx, y: dy };
  return { x: 100 - dy, y: dx };
}

export const TOKEN_SIZE_STYLE = {
  width: "clamp(18px, 4.2cqi, 44px)",
  height: "clamp(18px, 4.2cqi, 44px)",
} as const;
