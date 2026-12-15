"use client";

import React, { useImperativeHandle, useRef, useState } from "react";

export interface DissolveSearchInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> {
  value: string;
  onValueChange: (next: string) => void;
  clearButtonTestId?: string;
  searchCompleted?: boolean;
  ghostOffsetClassName?: string;
}

export const DissolveSearchInput = React.forwardRef<HTMLInputElement, DissolveSearchInputProps>(
  function DissolveSearchInput(
    {
      value,
      onValueChange,
      clearButtonTestId,
      searchCompleted = false,
      ghostOffsetClassName = "left-3.5",
      className = "",
      onFocus,
      onKeyDown,
      ...rest
    },
    forwardedRef
  ) {
    const [ghostText, setGhostText] = useState<string | null>(null);
    const [ghostKey, setGhostKey] = useState(0);
    const inputRef = useRef<HTMLInputElement | null>(null);
    const completedSearchRef = useRef(false);

    useImperativeHandle(forwardedRef, () => inputRef.current as HTMLInputElement);

    const triggerDissolveClear = (focusAfter = true) => {
      if (value.trim().length > 0) {
        setGhostText(value);
        setGhostKey((k) => k + 1);
      }
      completedSearchRef.current = false;
      onValueChange("");
      if (focusAfter) inputRef.current?.focus();
    };

    return (
      <div className="relative flex items-center w-full">
        <input
          ref={inputRef}
          value={value}
          onChange={(e) => {
            completedSearchRef.current = false;
            onValueChange(e.target.value);
          }}
          onKeyDown={(e) => {
            onKeyDown?.(e);
            if (e.key === "Enter" && value.trim()) {
              completedSearchRef.current = true;
            } else if (e.key === "Escape" && !e.defaultPrevented && value) {
              e.preventDefault();
              triggerDissolveClear(true);
            }
          }}
          onFocus={(e) => {
            if ((completedSearchRef.current || searchCompleted) && value.trim().length > 0) {
              triggerDissolveClear(false);
            }
            onFocus?.(e);
          }}
          className={`w-full min-h-[44px] pr-20 text-sm ${className}`}
          {...rest}
        />

        {ghostText && (
          <span
            key={ghostKey}
            aria-hidden="true"
            onAnimationEnd={() => setGhostText(null)}
            className={`pointer-events-none absolute ${ghostOffsetClassName} inset-y-0 flex items-center text-sm text-muted truncate max-w-[calc(100%-5.5rem)] animate-text-dissolve`}
          >
            {ghostText}
          </span>
        )}

        {value.length > 0 && (
          <button
            type="button"
            data-testid={clearButtonTestId}
            onClick={() => triggerDissolveClear(true)}
            aria-label="Clear search"
            className="absolute right-1 min-h-[44px] px-2.5 rounded-control text-sm font-semibold text-foreground/80 hover:text-foreground bg-surface-2/90 border border-border/70 touch-manipulation transition-colors cursor-pointer"
          >
            Clear
          </button>
        )}
      </div>
    );
  }
);
