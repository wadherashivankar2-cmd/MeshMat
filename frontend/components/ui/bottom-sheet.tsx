"use client";

import * as React from "react";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";
import { useAnimatedPresence } from "@/lib/use-animated-presence";

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function useDialogFocusTrap(
  isOpen: boolean,
  containerRef: React.RefObject<HTMLElement | null>,
  onClose: () => void
) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const prevActive = document.activeElement as HTMLElement | null;
    let raf = 0;

    const focusFirst = () => {
      const container = containerRef.current;
      if (!container) {
        raf = requestAnimationFrame(focusFirst);
        return;
      }
      if (container.contains(document.activeElement)) return;
      const focusables = Array.from(
        container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((el) => el.offsetParent !== null || el.getClientRects().length > 0);
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        container.focus();
      }
    };

    raf = requestAnimationFrame(focusFirst);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const container = containerRef.current;
      if (!container) return;

      const focusables = Array.from(
        container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((el) => el.offsetParent !== null || el.getClientRects().length > 0);
      if (focusables.length === 0) {
        e.preventDefault();
        container.focus();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (e.shiftKey) {
        if (!active || active === first || !container.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (!active || active === last || !container.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", handleKeyDown, true);
      if (
        prevActive &&
        typeof prevActive.focus === "function" &&
        !document.activeElement?.closest('[role="dialog"]')
      ) {
        prevActive.focus();
      }
    };
  }, [isOpen, containerRef]);
}

export interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}

export function BottomSheet({ isOpen, onClose, title, description, children, className }: BottomSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const { rendered, isExiting } = useAnimatedPresence(isOpen, 150);
  useDialogFocusTrap(isOpen, sheetRef, onClose);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!rendered) return null;

  return (
    <div
      className={cn(
        "fixed inset-0 z-[80] flex items-end sm:items-center justify-center",
        isExiting && "pointer-events-none"
      )}
    >
      {/* Backdrop */}
      <div
        className={cn(
          "fixed inset-0 bg-black/60 backdrop-blur-sm",
          isExiting ? "animate-backdrop-out" : "animate-backdrop-in"
        )}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Sheet / Dialog surface */}
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        aria-labelledby={title ? "sheet-title" : undefined}
        className={cn(
          "relative z-10 w-full max-w-lg bg-surface border border-border rounded-t-modal sm:rounded-modal shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_12px_32px_rgba(0,0,0,0.45)] p-5 sm:p-6",
          "max-h-[90vh] overflow-y-auto card-metallic focus:outline-none",
          isExiting ? "animate-modal-out" : "animate-modal-in",
          className
        )}
      >
        {/* Mobile handle indicator */}
        <div className="sm:hidden flex justify-center -mt-2 mb-3">
          <div className="w-12 h-1.5 rounded-full bg-border" />
        </div>

        {/* Header */}
        <div className="relative z-10 flex items-start justify-between pb-3">
          <div>
            {title && (
              <h2 id="sheet-title" className="text-lg font-bold text-foreground">
                {title}
              </h2>
            )}
            {description && <p className="text-sm text-muted mt-0.5">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-muted hover:text-foreground hover:bg-surface-2 transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="mt-2">{children}</div>
      </div>
    </div>
  );
}
