"use client";

import React, { useEffect, useState } from "react";
import { GraphExplorer } from "@/components/graph/graph-explorer";
import { IntelligenceGraphSkeleton } from "@/components/ui/skeleton";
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
  const [isLoading, setIsLoading] = useState<boolean>(false);

  useEffect(() => {
    const hasConfiguredApi = Boolean(
      process.env.NEXT_PUBLIC_API_URLS?.trim() ||
        process.env.NEXT_PUBLIC_API_BASE_URL?.trim() ||
        process.env.NEXT_PUBLIC_API_URL?.trim()
    );
    const wantsLive =
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("live") === "1";

    if (!hasConfiguredApi && !wantsLive) {
      return;
    }

    let active = true;
    setIsLoading(true);
    loadGraphSnapshot()
      .then((result) => {
        if (active) {
          setGraphState(result);
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  if (isLoading) {
    return <IntelligenceGraphSkeleton label="Loading Relate tactical intelligence graph..." />;
  }

  return <GraphExplorer mode={graphState.mode} snapshot={graphState.snapshot} />;
}
