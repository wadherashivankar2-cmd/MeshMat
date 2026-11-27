"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";

interface RouteErrorFallbackProps {
  error: Error & { digest?: string };
  reset: () => void;
  routeLabel?: string;
}

export function RouteErrorFallback({
  error,
  reset,
  routeLabel = "Page",
}: RouteErrorFallbackProps) {
  return (
    <div
      role="alert"
      data-testid="route-error-fallback"
      className="min-h-[60dvh] w-full flex items-center justify-center p-4"
    >
      <div className="max-w-md w-full rounded-2xl border border-rose-500/30 bg-surface p-6 text-center space-y-4 shadow-2xl">
        <div className="mx-auto w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
          <AlertTriangle className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-black text-foreground">
            {routeLabel} encountered an error
          </h2>
          <p className="text-xs text-muted break-words">
            {error?.message || "An unexpected error occurred."}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-primary text-slate-950 font-black text-xs inline-flex items-center gap-1.5 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Reset</span>
          </button>
          <Link
            href="/"
            className="min-h-[44px] px-4 py-2 rounded-xl border border-white/15 bg-surface-2 text-foreground font-bold text-xs inline-flex items-center gap-1.5 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Home className="w-4 h-4" aria-hidden="true" />
            <span>Go Home</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

export function RouteNotFoundFallback({
  routeLabel = "Page",
}: {
  routeLabel?: string;
}) {
  return (
    <div
      data-testid="route-not-found-fallback"
      className="min-h-[60dvh] w-full flex items-center justify-center p-4"
    >
      <div className="max-w-md w-full rounded-2xl border border-white/15 bg-surface p-6 text-center space-y-4 shadow-2xl">
        <div className="mx-auto w-12 h-12 rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center font-mono font-black text-primary text-lg">
          404
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-black text-foreground">
            {routeLabel} not found
          </h2>
          <p className="text-xs text-muted">
            The requested view does not exist or has moved.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => window.location.assign("/")}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-primary text-slate-950 font-black text-xs inline-flex items-center gap-1.5 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Reset</span>
          </button>
          <Link
            href="/"
            className="min-h-[44px] px-4 py-2 rounded-xl border border-white/15 bg-surface-2 text-foreground font-bold text-xs inline-flex items-center gap-1.5 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Home className="w-4 h-4" aria-hidden="true" />
            <span>Go Home</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
