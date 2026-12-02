"use client";

import React, { useEffect, useState } from "react";
import { GraphExplorer } from "@/components/graph/graph-explorer";
import {
  getOfflineSnapshot,
  loadGraphSnapshot,
  type GraphLoadResult,
} from "@/lib/graph/client";

export default function IntelligencePage() {
  const [graphState, setGraphState] = useState<GraphLoadResult>(() => ({
    mode: "snapshot",
    snapshot: getOfflineSnapshot(),
  }));

  useEffect(() => {
    const hasConfiguredApi = Boolean(process.env.NEXT_PUBLIC_API_URL?.trim());
    const wantsLive =
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("live") === "1";

    if (!hasConfiguredApi && !wantsLive) {
      return;
    }

    let active = true;
    loadGraphSnapshot().then((result) => {
      if (active) {
        setGraphState(result);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return <GraphExplorer mode={graphState.mode} snapshot={graphState.snapshot} />;
}
