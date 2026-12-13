"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type SearchCategoryChip =
  | "Skill"
  | "Symptom"
  | "Drill"
  | "5v5"
  | "7v7"
  | "9v9"
  | "11v11"
  | "Player"
  | "Pattern"
  | "Adjustment"
  | "Principle"
  | "Report";

export interface SearchAutocompleteOption<T = unknown> {
  id: string;
  label: string;
  subtitle?: string;
  category: SearchCategoryChip | string;
  secondaryChips?: string[];
  keywords?: string[];
  data?: T;
}

export interface SearchAutocompleteProps<T = unknown> {
  options: SearchAutocompleteOption<T>[];
  value?: string;
  onValueChange?: (value: string) => void;
  onDebouncedChange?: (debouncedValue: string) => void;
  onSelect: (option: SearchAutocompleteOption<T>) => void;
  placeholder?: string;
  ariaLabel?: string;
  debounceMs?: number;
  maxResults?: number;
  emptyMessage?: string;
  className?: string;
  inputClassName?: string;
  testId?: string;
  id?: string;
}

function getChipTone(chip: string): string {
  const norm = chip.trim().toLowerCase();
  if (norm === "skill") return "bg-sky-500/15 text-sky-300 border-sky-400/35";
  if (norm === "symptom") return "bg-pink-500/15 text-pink-300 border-pink-400/35";
  if (norm === "drill") return "bg-teal-500/15 text-teal-300 border-teal-400/35";
  if (norm === "pattern") return "bg-amber-500/15 text-amber-300 border-amber-400/35";
  if (norm === "5v5" || norm === "7v7" || norm === "9v9" || norm === "11v11") {
    return "bg-emerald-500/15 text-emerald-300 border-emerald-400/35";
  }
  return "bg-primary/15 text-primary border-primary/35";
}

export function SearchAutocomplete<T = unknown>({
  options,
  value,
  onValueChange,
  onDebouncedChange,
  onSelect,
  placeholder = "Search...",
  ariaLabel = "Search",
  debounceMs = 250,
  maxResults = 8,
  emptyMessage = "No matching results",
  className,
  inputClassName,
  testId,
  id,
}: SearchAutocompleteProps<T>) {
  const generatedId = useId();
  const inputId = id || `search-ac-${generatedId}`;
  const listboxId = `${inputId}-listbox`;

  const [internalValue, setInternalValue] = useState<string>(value ?? "");
  const query = value !== undefined ? value : internalValue;

  const [debouncedQuery, setDebouncedQuery] = useState<string>(query);
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query);
      onDebouncedChange?.(query);
    }, debounceMs);
    return () => window.clearTimeout(timer);
  }, [query, debounceMs, onDebouncedChange]);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  const filteredOptions = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (!q) {
      return options.slice(0, maxResults);
    }
    const tokens = q.split(/\s+/).filter(Boolean);
    return options
      .filter((opt) => {
        const haystack = [
          opt.label,
          opt.subtitle || "",
          opt.category,
          ...(opt.secondaryChips || []),
          ...(opt.keywords || []),
        ]
          .join(" ")
          .toLowerCase();
        return tokens.every((tok) => haystack.includes(tok));
      })
      .slice(0, maxResults);
  }, [options, debouncedQuery, maxResults]);

  useEffect(() => {
    if (!isOpen) {
      setActiveIndex(-1);
    } else if (activeIndex >= filteredOptions.length) {
      setActiveIndex(filteredOptions.length > 0 ? 0 : -1);
    }
  }, [isOpen, filteredOptions.length, activeIndex]);

  const setQuery = (next: string) => {
    if (value === undefined) {
      setInternalValue(next);
    }
    onValueChange?.(next);
  };

  const commitSelection = (option: SearchAutocompleteOption<T>) => {
    onSelect(option);
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setActiveIndex(filteredOptions.length > 0 ? 0 : -1);
      } else if (filteredOptions.length > 0) {
        setActiveIndex((prev) => (prev + 1) % filteredOptions.length);
      }
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setActiveIndex(filteredOptions.length > 0 ? filteredOptions.length - 1 : -1);
      } else if (filteredOptions.length > 0) {
        setActiveIndex((prev) => (prev <= 0 ? filteredOptions.length - 1 : prev - 1));
      }
      return;
    }

    if (e.key === "Enter") {
      if (isOpen && activeIndex >= 0 && activeIndex < filteredOptions.length) {
        e.preventDefault();
        commitSelection(filteredOptions[activeIndex]);
      }
      return;
    }

    if (e.key === "Escape") {
      if (isOpen) {
        e.preventDefault();
        setIsOpen(false);
        setActiveIndex(-1);
      }
    }
  };

  const activeOptionId =
    isOpen && activeIndex >= 0 && filteredOptions[activeIndex]
      ? `${inputId}-option-${activeIndex}`
      : undefined;

  return (
    <div ref={containerRef} className={cn("relative w-full", className)}>
      <div className="relative flex items-center">
        <Search
          className="w-4 h-4 text-muted pointer-events-none absolute left-3.5"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          aria-label={ariaLabel}
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={activeOptionId}
          data-testid={testId}
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          className={cn(
            "w-full h-11 pl-10 pr-10 rounded-control bg-surface-2 border border-border text-foreground text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all shadow-inner placeholder:text-muted/70",
            inputClassName
          )}
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setQuery("");
              setDebouncedQuery("");
              onDebouncedChange?.("");
              setIsOpen(false);
              setActiveIndex(-1);
              inputRef.current?.focus();
            }}
            className="absolute right-0 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-muted hover:text-foreground cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {isOpen && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={`${ariaLabel} suggestions`}
          data-testid={testId ? `${testId}-listbox` : undefined}
          className="absolute z-50 left-0 right-0 mt-1.5 max-h-72 overflow-y-auto rounded-inner bg-surface border border-border shadow-2xl p-1.5 space-y-1 backdrop-blur-xl"
        >
          {filteredOptions.length === 0 ? (
            <li
              role="presentation"
              className="px-3 py-2.5 text-xs text-muted text-center"
            >
              {emptyMessage}
            </li>
          ) : (
            filteredOptions.map((option, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <li
                  key={option.id}
                  id={`${inputId}-option-${idx}`}
                  role="option"
                  aria-selected={isSelected}
                  onMouseDown={(e) => {
                    e.preventDefault();
                  }}
                  onClick={() => {
                    commitSelection(option);
                  }}
                  onMouseEnter={() => setActiveIndex(idx)}
                  className={cn(
                    "w-full min-h-[44px] px-3 py-2 rounded-lg flex items-center justify-between gap-2 text-left cursor-pointer touch-manipulation transition-colors",
                    isSelected
                      ? "bg-primary/15 text-foreground ring-1 ring-primary/40"
                      : "hover:bg-surface-2 text-foreground"
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold truncate">{option.label}</div>
                    {option.subtitle && (
                      <div className="text-[11px] text-muted truncate">
                        {option.subtitle}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1 shrink-0">
                    <span
                      className={cn(
                        "px-1.5 py-0.5 rounded-badge text-[10px] font-mono font-bold border",
                        getChipTone(option.category)
                      )}
                    >
                      {option.category}
                    </span>
                    {option.secondaryChips?.slice(0, 3).map((chip) => (
                      <span
                        key={chip}
                        className={cn(
                          "px-1.5 py-0.5 rounded-badge text-[10px] font-mono font-bold border",
                          getChipTone(chip)
                        )}
                      >
                        {chip}
                      </span>
                    ))}
                  </div>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
