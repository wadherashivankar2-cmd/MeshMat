import * as React from "react";
import { cn } from "@/lib/utils";

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse motion-reduce:animate-none rounded-md bg-emerald-500/[0.11] border border-emerald-500/[0.14]",
        className
      )}
      {...props}
    />
  );
}

export interface PitchBoardSkeletonProps {
  variant?: "squad" | "simulate";
  label?: string;
  className?: string;
}

export function PitchBoardSkeleton({
  variant = "squad",
  label = "Loading tactical pitch...",
  className,
}: PitchBoardSkeletonProps) {
  return (
    <div
      role="status"
      aria-label={label}
      data-testid="pitch-board-skeleton"
      className={cn("w-full space-y-3", className)}
    >
      {/* Top HUD Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-2xl border border-border bg-surface/80">
        <div className="flex items-center gap-2.5">
          <Skeleton className="w-7 h-7 rounded-lg" />
          <Skeleton className="h-6 w-44 rounded-lg" />
          <Skeleton className="h-6 w-16 rounded-badge hidden sm:block" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-24 rounded-control" />
          <Skeleton className="h-9 w-24 rounded-control" />
          <Skeleton className="h-9 w-28 rounded-control hidden sm:block" />
        </div>
      </div>

      {/* Main 2-column Pitch + Side Panel Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
        {/* Left/Center Pitch Area */}
        <div className="lg:col-span-8 rounded-card border border-emerald-500/20 bg-surface/75 p-3 sm:p-4 flex flex-col gap-3 min-h-[380px] sm:min-h-[480px]">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-5 w-32 rounded-badge" />
            <div className="flex items-center gap-1.5">
              <Skeleton className="h-7 w-12 rounded-badge" />
              <Skeleton className="h-7 w-12 rounded-badge" />
              <Skeleton className="h-7 w-12 rounded-badge" />
            </div>
          </div>

          <div className="relative flex-1 rounded-inner border border-emerald-500/20 bg-emerald-950/20 overflow-hidden p-4 flex flex-col justify-between">
            <Skeleton className="h-16 w-40 mx-auto rounded-lg" />
            <div className="grid grid-cols-3 gap-4 place-items-center py-4">
              <Skeleton className="w-10 h-10 rounded-full" />
              <Skeleton className="w-10 h-10 rounded-full" />
              <Skeleton className="w-10 h-10 rounded-full" />
            </div>
            <div className="grid grid-cols-4 gap-3 place-items-center py-2">
              <Skeleton className="w-10 h-10 rounded-full" />
              <Skeleton className="w-10 h-10 rounded-full" />
              <Skeleton className="w-10 h-10 rounded-full" />
              <Skeleton className="w-10 h-10 rounded-full" />
            </div>
            <Skeleton className="h-14 w-36 mx-auto rounded-lg" />
          </div>
        </div>

        {/* Right Bench / Tactical Controls Column */}
        <div className="lg:col-span-4 rounded-card border border-border bg-surface/80 p-3.5 space-y-3 flex flex-col">
          <div className="flex items-center justify-between">
            <Skeleton className="h-5 w-28 rounded-md" />
            <Skeleton className="h-5 w-14 rounded-badge" />
          </div>
          {variant === "simulate" ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                <Skeleton className="h-10 rounded-control" />
                <Skeleton className="h-10 rounded-control" />
              </div>
              <Skeleton className="h-24 w-full rounded-inner" />
              <Skeleton className="h-20 w-full rounded-inner" />
              <Skeleton className="h-11 w-full rounded-control mt-auto" />
            </>
          ) : (
            <div className="space-y-2 flex-1">
              {[0, 1, 2, 3, 4].map((idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2.5 p-2 rounded-inner border border-border/60 bg-surface-2/40"
                >
                  <Skeleton className="w-9 h-9 rounded-full shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-28 rounded" />
                    <Skeleton className="h-3 w-16 rounded" />
                  </div>
                  <Skeleton className="h-6 w-10 rounded-badge shrink-0" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}

export interface IntelligenceGraphSkeletonProps {
  label?: string;
  className?: string;
}

export function IntelligenceGraphSkeleton({
  label = "Loading tactical intelligence graph...",
  className,
}: IntelligenceGraphSkeletonProps) {
  return (
    <div
      role="status"
      aria-label={label}
      data-testid="intelligence-graph-skeleton"
      className={cn("w-full max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4", className)}
    >
      {/* Header Card */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-card bg-surface/90 border border-border p-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Skeleton className="h-6 w-52 rounded-lg" />
            <Skeleton className="h-5 w-20 rounded-badge" />
          </div>
          <Skeleton className="h-4 w-72 max-w-full rounded" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-10 w-32 rounded-control" />
          <Skeleton className="h-8 w-28 rounded-lg" />
          <Skeleton className="h-8 w-36 rounded-lg" />
        </div>
      </div>

      {/* Legend + Format Pills + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-surface/80 border border-border p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
            <Skeleton key={idx} className="h-6 w-16 rounded-md" />
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-52 rounded-control" />
          <Skeleton className="h-8 w-36 rounded-control" />
        </div>
      </div>

      {/* 7-Column Graph Canvas Skeleton */}
      <div className="rounded-card bg-surface/80 border border-border p-4">
        <div className="grid grid-cols-3 sm:grid-cols-7 gap-3 min-h-[280px] items-center">
          {[0, 1, 2, 3, 4, 5, 6].map((col) => (
            <div key={col} className="space-y-3">
              <Skeleton className="h-3.5 w-16 mx-auto rounded" />
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
              {col % 2 === 0 && <Skeleton className="h-12 w-full rounded-xl hidden sm:block" />}
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Node Details Skeleton */}
      <div className="rounded-card bg-surface/90 border border-border p-4 space-y-4">
        <div className="flex items-center justify-between border-b border-border/60 pb-3">
          <div className="flex items-center gap-2">
            <Skeleton className="h-6 w-20 rounded-md" />
            <Skeleton className="h-6 w-44 rounded-md" />
          </div>
          <Skeleton className="h-4 w-24 rounded" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Skeleton className="h-4 w-36 rounded" />
            <Skeleton className="h-11 w-full rounded-inner" />
            <Skeleton className="h-11 w-full rounded-inner" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-36 rounded" />
            <Skeleton className="h-14 w-full rounded-inner" />
            <Skeleton className="h-14 w-full rounded-inner" />
          </div>
        </div>
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}

export interface CardListSkeletonProps {
  count?: number;
  columns?: 1 | 2;
  showHeader?: boolean;
  label?: string;
  className?: string;
}

export function CardListSkeleton({
  count = 3,
  columns = 1,
  showHeader = true,
  label = "Loading items...",
  className,
}: CardListSkeletonProps) {
  return (
    <div
      role="status"
      aria-label={label}
      data-testid="card-list-skeleton"
      className={cn("w-full space-y-3", className)}
    >
      {showHeader && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-card bg-surface border border-border">
          <div className="flex items-center gap-3">
            <Skeleton className="w-10 h-10 rounded-inner shrink-0" />
            <div className="space-y-1.5">
              <Skeleton className="h-5 w-44 rounded-md" />
              <Skeleton className="h-3.5 w-28 rounded" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-10 w-44 rounded-control" />
            <Skeleton className="h-10 w-28 rounded-control" />
          </div>
        </div>
      )}

      <div
        className={cn(
          "grid gap-3",
          columns === 2 ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1"
        )}
      >
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            className="p-4 rounded-card bg-surface border border-border space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Skeleton className="h-5 w-24 rounded-md" />
                <Skeleton className="h-5 w-14 rounded-badge" />
                <Skeleton className="h-5 w-20 rounded-badge" />
              </div>
              <Skeleton className="h-6 w-16 rounded-badge" />
            </div>
            <Skeleton className="h-4 w-3/4 rounded" />
            <Skeleton className="h-3.5 w-1/2 rounded" />
            <div className="pt-2 border-t border-border/50 flex items-center justify-between gap-2">
              <Skeleton className="h-8 w-24 rounded-xl" />
              <Skeleton className="h-8 w-28 rounded-xl" />
            </div>
          </div>
        ))}
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}
