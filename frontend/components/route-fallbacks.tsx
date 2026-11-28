"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw, Home, RefreshCw } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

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
            {routeLabel} hit a snag
          </h2>
          <p className="text-xs text-muted break-words leading-relaxed">
            Something went wrong while loading this view. Your saved squad data is safe.
          </p>
          {error?.message && (
            <p className="text-[11px] font-mono text-rose-300/90 break-words">
              {error.message}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            data-testid="route-error-retry"
            onClick={() => reset()}
            className="min-h-[44px] min-w-[44px] px-4 py-2 rounded-xl bg-primary text-slate-950 font-black text-xs inline-flex items-center gap-1.5 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Retry</span>
          </button>
          <Link
            href="/"
            className="min-h-[44px] min-w-[44px] px-4 py-2 rounded-xl border border-white/15 bg-surface-2 text-foreground font-bold text-xs inline-flex items-center gap-1.5 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
            className="min-h-[44px] min-w-[44px] px-4 py-2 rounded-xl bg-primary text-slate-950 font-black text-xs inline-flex items-center gap-1.5 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Reset</span>
          </button>
          <Link
            href="/"
            className="min-h-[44px] min-w-[44px] px-4 py-2 rounded-xl border border-white/15 bg-surface-2 text-foreground font-bold text-xs inline-flex items-center gap-1.5 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Home className="w-4 h-4" aria-hidden="true" />
            <span>Go Home</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

export function RouteLoadingSkeleton({ label = "Loading view..." }: { label?: string }) {
  return (
    <div
      role="status"
      aria-label={label}
      data-testid="route-loading-skeleton"
      className="w-full space-y-4 p-3 md:p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-10 w-56 rounded-xl" />
        <Skeleton className="h-10 w-32 rounded-xl" />
      </div>
      <Skeleton className="h-[52vh] min-h-[260px] w-full rounded-2xl" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Skeleton className="h-20 rounded-xl" />
        <Skeleton className="h-20 rounded-xl" />
        <Skeleton className="h-20 rounded-xl" />
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}
