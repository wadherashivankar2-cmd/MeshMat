"use client";

import React, { useEffect } from "react";
import { AlertTriangle, Undo, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatPossessionLostBody } from "@/lib/simulate/secondaryLanes";

export interface PossessionLostPopupProps {
  interceptorName: string;
  fromName: string;
  toName: string;
  chancePct: number;
  onLane?: boolean;
  astrayTemplate?: string;
  canUndo: boolean;
  prefersReducedMotion?: boolean;
  onClose: () => void;
  onUndo: () => void;
}

export function PossessionLostPopup({
  interceptorName,
  fromName,
  toName,
  chancePct,
  onLane = true,
  astrayTemplate,
  canUndo,
  prefersReducedMotion = false,
  onClose,
  onUndo,
}: PossessionLostPopupProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center p-3 pointer-events-none">
      <div
        data-testid="possession-lost-popup"
        role="region"
        aria-label="You lost possession"
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        className={cn(
          "pointer-events-auto relative w-full max-w-[calc(100%-16px)] sm:w-[360px] sm:max-w-[420px] rounded-2xl border border-rose-400/45 bg-slate-950/92 text-white shadow-[0_18px_48px_rgba(0,0,0,0.65)] backdrop-blur-md p-4",
          !prefersReducedMotion && "animate-in fade-in zoom-in-95 duration-150",
          "motion-reduce:animate-none motion-reduce:transition-none"
        )}
      >
        <button
          type="button"
          data-testid="possession-lost-close"
          aria-label="Close"
          onClick={onClose}
          className="absolute top-3 right-3 inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="flex items-start gap-2.5 pr-8">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-300">
            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-black tracking-tight text-white">
              You lost possession
            </h3>
            <p className="mt-1 text-xs text-slate-200 leading-snug" data-testid="possession-lost-body">
              {onLane === false ? (
                formatPossessionLostBody({
                  interceptorName,
                  fromName,
                  toName,
                  chancePct,
                  onLane: false,
                  astrayTemplate,
                })
              ) : (
                <>
                  <span className="font-bold text-rose-300">{interceptorName}</span> won the ball —{" "}
                  <span className="font-semibold text-white">{fromName}</span> →{" "}
                  <span className="font-semibold text-white">{toName}</span> ({chancePct}%)
                </>
              )}
            </p>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid="possession-lost-undo"
            disabled={!canUndo}
            onClick={onUndo}
            className="min-h-[38px] sm:min-h-0 sm:h-8 px-3 text-xs font-bold gap-1.5 border-rose-300/40 bg-rose-500/15 text-white hover:bg-rose-500/25"
          >
            <Undo className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Undo pass</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
