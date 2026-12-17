"use client";

import { useEffect, useState } from "react";

/**
 * Keeps a modal/drawer mounted briefly while its symmetric exit animation plays.
 */
export function useAnimatedPresence(isOpen: boolean, exitMs = 150) {
  const [rendered, setRendered] = useState(isOpen);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setRendered(true);
      setExiting(false);
      return;
    }
    if (!rendered) return;
    setExiting(true);
    const timer = window.setTimeout(() => {
      setRendered(false);
      setExiting(false);
    }, exitMs);
    return () => window.clearTimeout(timer);
  }, [isOpen, rendered, exitMs]);

  return { rendered, isExiting: exiting };
}
