"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { Globe, Search, Check, ChevronDown } from "lucide-react";
import { LANGUAGES, LanguageOption, getStoredLanguage, setStoredLanguage, findLanguage, DEFAULT_LANGUAGE } from "@/lib/languages";
import { getLocaleStatus } from "@/lib/locales";
import { cn } from "@/lib/utils";

interface LanguageSelectorProps {
  value?: string;
  onChange?: (language: string) => void;
  variant?: "inline" | "badge" | "compact";
  className?: string;
  label?: string;
  hideSublines?: boolean;
  usePortal?: boolean;
}

export function LanguageSelector({
  value,
  onChange,
  variant = "inline",
  className,
  label = "Preferred Language",
  hideSublines = false,
  usePortal = false,
}: LanguageSelectorProps) {
  // Always default to English on SSR to ensure identical hydration tree
  const [selectedLang, setSelectedLang] = useState<string>(value || "English");
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const portalRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [dropdownPos, setDropdownPos] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
    maxHeight: number;
  } | null>(null);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current || typeof window === "undefined") return;
    const rect = triggerRef.current.getBoundingClientRect();
    const margin = 8;
    const spaceBelow = window.innerHeight - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const width = Math.min(rect.width, window.innerWidth - margin * 2);
    const left = Math.max(margin, Math.min(rect.left, window.innerWidth - width - margin));
    if (spaceBelow >= 240 || spaceBelow >= spaceAbove) {
      setDropdownPos({
        top: rect.bottom + 6,
        left,
        width,
        maxHeight: Math.max(180, Math.min(340, spaceBelow)),
      });
    } else {
      setDropdownPos({
        bottom: window.innerHeight - rect.top + 6,
        left,
        width,
        maxHeight: Math.max(180, Math.min(340, spaceAbove)),
      });
    }
  }, []);

  useEffect(() => {
    if (value) {
      setSelectedLang(value);
    } else {
      const stored = getStoredLanguage();
      if (stored) {
        setSelectedLang(stored);
      }
    }
  }, [value]);

  // Listen to cross-component language change events
  useEffect(() => {
    const handleLangChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ language: string }>;
      if (customEvent.detail?.language) {
        setSelectedLang(customEvent.detail.language);
      }
    };
    window.addEventListener("meshmat:language_changed", handleLangChange);
    return () => window.removeEventListener("meshmat:language_changed", handleLangChange);
  }, []);

  // Close when clicking outside or pressing Escape, and keep portaled menu positioned
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(target) &&
        (!portalRef.current || !portalRef.current.contains(target))
      ) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setIsOpen(false);
      }
    };
    if (isOpen) {
      updatePosition();
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
      window.addEventListener("resize", updatePosition);
      window.addEventListener("scroll", updatePosition, true);
      setTimeout(() => searchInputRef.current?.focus(), 50);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [isOpen, updatePosition]);

  const activeOption = findLanguage(selectedLang) || DEFAULT_LANGUAGE;
  const activeLocaleStatus = getLocaleStatus(activeOption.id);

  const filteredLanguages = LANGUAGES.filter((lang) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      lang.name.toLowerCase().includes(q) ||
      lang.englishName.toLowerCase().includes(q) ||
      lang.nativeName.toLowerCase().includes(q) ||
      lang.label.toLowerCase().includes(q) ||
      lang.id.toLowerCase().includes(q) ||
      lang.code.toLowerCase().includes(q)
    );
  });

  const handleSelect = (lang: LanguageOption) => {
    setSelectedLang(lang.name);
    setStoredLanguage(lang.name);
    onChange?.(lang.name);
    setIsOpen(false);
    setSearchQuery("");
  };

  // Compact Badge Variant (for Top Nav / Header)
  if (variant === "badge") {
    const shortCode = (activeOption.id || "en").slice(0, 3).toUpperCase();
    const displayName =
      activeOption.nativeName.length > 8
        ? activeOption.nativeName.slice(0, 7) + "…"
        : activeOption.nativeName;

    return (
      <div className={cn("relative inline-block", className)} ref={dropdownRef}>
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className={cn(
            "flex items-center gap-1 sm:gap-1.5 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-xl border transition-all select-none text-xs font-semibold",
            isOpen
              ? "bg-amber-400/20 border-amber-400/80 text-warn ring-1 ring-amber-400/40"
              : "bg-surface-2 hover:bg-surface-hover border-border text-muted hover:text-foreground"
          )}
          title={`Language: ${activeOption.label}`}
          aria-label="Select preferred language"
        >
          <Globe className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="font-mono text-xs sm:text-xs font-bold text-foreground sm:hidden">
            {shortCode}
          </span>
          <span className="font-mono text-xs font-bold text-foreground hidden sm:inline">
            {displayName}
          </span>
          <ChevronDown className={cn("w-3 h-3 text-muted shrink-0 transition-transform", isOpen && "rotate-180")} />
        </button>

        {isOpen && (
          <div className="absolute end-0 mt-2 w-72 max-h-96 rounded-2xl bg-surface border border-border shadow-2xl backdrop-blur-2xl z-[80] p-2 flex flex-col space-y-2 animate-in fade-in zoom-in-95 duration-150">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute start-3 top-3 text-muted" />
              <input
                ref={searchInputRef}
                type="text"
                aria-label="Search languages"
                placeholder="Search 100+ languages..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full ps-9 pe-3 py-2 text-xs rounded-xl bg-surface-2 border border-border text-foreground placeholder:text-muted focus:outline-none focus:border-amber-400"
              />
            </div>
            {activeLocaleStatus === "machine" && (
              <p
                data-testid="machine-translated-note"
                className="px-2 text-xs text-muted font-medium"
              >
                Machine-translated, unreviewed
              </p>
            )}
            <div className="overflow-y-auto max-h-72 space-y-1 pe-1 custom-scrollbar">
              {filteredLanguages.map((lang) => {
                const isSelected = activeOption.id === lang.id;
                return (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => handleSelect(lang)}
                    className={cn(
                      "w-full text-start px-3 py-2 rounded-xl text-xs flex items-center justify-between transition-colors",
                      isSelected
                        ? "bg-amber-400/15 text-warn font-bold border border-amber-400/30"
                        : "hover:bg-white/[0.06] text-foreground"
                    )}
                  >
                    <span className="truncate">
                      <span className="font-bold">{lang.nativeName}</span>{" "}
                      <span className="text-xs text-muted">({lang.name})</span>
                    </span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                  </button>
                );
              })}
              {filteredLanguages.length === 0 && (
                <div className="py-4 text-center text-xs text-muted">No language matches found</div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Inline / Modal Form Variant
  return (
    <div className={cn("relative space-y-1.5", className)} ref={dropdownRef}>
      {label && (
        <div className="flex items-center justify-between">
          <label className="text-sm font-bold text-foreground flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-amber-400" />
            <span>{label}</span>
          </label>
          {!hideSublines && (
            <span className="text-xs font-mono font-bold text-foreground uppercase tracking-wider">
              Languages
            </span>
          )}
        </div>
      )}

      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "w-full h-14 px-4 rounded-control border text-start flex items-center justify-between transition-all duration-200 select-none",
          isOpen
            ? "border-amber-400 bg-surface-2 ring-2 ring-amber-400/20 shadow-lg"
            : "border-border bg-surface-2 hover:bg-surface-hover text-foreground"
        )}
      >
        <div className="flex items-center gap-3 truncate">
          <Globe className="w-5 h-5 text-amber-400 shrink-0" />
          <div className="flex flex-col truncate">
            <span className="text-sm font-extrabold text-foreground truncate">
              {activeOption.nativeName}
            </span>
            {!hideSublines && (
              <span className="text-xs text-muted truncate">
                {activeOption.name}
              </span>
            )}
          </div>
        </div>
        <ChevronDown className={cn("w-4 h-4 text-muted shrink-0 transition-transform", isOpen && "rotate-180")} />
      </button>

      {activeLocaleStatus === "machine" && (
        <p
          data-testid="machine-translated-note"
          className="text-sm text-muted font-medium px-1"
        >
          Machine-translated, unreviewed
        </p>
      )}

      {isOpen &&
        usePortal &&
        dropdownPos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={portalRef}
            data-testid="language-selector-menu"
            style={{
              top: dropdownPos.top,
              bottom: dropdownPos.bottom,
              left: dropdownPos.left,
              width: dropdownPos.width,
              maxHeight: dropdownPos.maxHeight,
            }}
            className="fixed rounded-2xl bg-surface border border-white/15 shadow-2xl backdrop-blur-2xl z-[200] p-3 flex flex-col gap-2 pointer-events-auto"
          >
            <div className="relative shrink-0">
              <Search className="w-4 h-4 absolute start-3 top-3 text-muted" />
              <input
                ref={searchInputRef}
                type="text"
                aria-label="Search languages"
                placeholder="Search by English or native script (e.g. हिन्दी, Español, German)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full ps-9 pe-3 py-2.5 text-xs sm:text-sm rounded-xl bg-surface-2 border border-white/10 text-foreground placeholder:text-muted focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="text-xs font-mono text-muted uppercase tracking-wider px-1 shrink-0">
              {filteredLanguages.length} Languages Available
            </div>

            <div className="overflow-y-auto flex-1 min-h-0 space-y-1 pe-1 custom-scrollbar">
              {filteredLanguages.map((lang) => {
                const isSelected = activeOption.id === lang.id;
                return (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => handleSelect(lang)}
                    className={cn(
                      "w-full text-start px-3.5 py-2.5 rounded-xl text-xs sm:text-sm flex items-center justify-between transition-all",
                      isSelected
                        ? "bg-amber-400/15 text-amber-300 font-bold border border-amber-400/40 shadow-sm"
                        : "hover:bg-white/[0.06] text-foreground border border-transparent"
                    )}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className="font-extrabold text-foreground">{lang.nativeName}</span>
                      <span className="text-xs text-muted font-normal">({lang.name})</span>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-amber-400 shrink-0" />}
                  </button>
                );
              })}
              {filteredLanguages.length === 0 && (
                <div className="py-6 text-center text-xs text-muted">
                  No matching language found. Try searching by native script or English.
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
      {isOpen && !usePortal && (
        <div
          data-testid="language-selector-menu"
          className="absolute start-0 end-0 top-full mt-2 rounded-2xl bg-surface border border-white/15 shadow-2xl backdrop-blur-2xl z-[80] p-3 space-y-2 animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="relative">
            <Search className="w-4 h-4 absolute start-3 top-3 text-muted" />
            <input
              ref={searchInputRef}
              type="text"
              aria-label="Search languages"
              placeholder="Search by English or native script (e.g. हिन्दी, Español, German)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full ps-9 pe-3 py-2.5 text-xs sm:text-sm rounded-xl bg-surface-2 border border-white/10 text-foreground placeholder:text-muted focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="text-xs font-mono text-muted uppercase tracking-wider px-1">
            {filteredLanguages.length} Languages Available
          </div>

          <div className="overflow-y-auto max-h-60 space-y-1 pe-1 custom-scrollbar">
            {filteredLanguages.map((lang) => {
              const isSelected = activeOption.id === lang.id;
              return (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => handleSelect(lang)}
                  className={cn(
                    "w-full text-start px-3.5 py-2.5 rounded-xl text-xs sm:text-sm flex items-center justify-between transition-all",
                    isSelected
                      ? "bg-amber-400/15 text-amber-300 font-bold border border-amber-400/40 shadow-sm"
                      : "hover:bg-white/[0.06] text-foreground border border-transparent"
                  )}
                >
                  <div className="flex items-center gap-2 truncate">
                    <span className="font-extrabold text-foreground">{lang.nativeName}</span>
                    <span className="text-xs text-muted font-normal">({lang.name})</span>
                  </div>
                  {isSelected && <Check className="w-4 h-4 text-amber-400 shrink-0" />}
                </button>
              );
            })}
            {filteredLanguages.length === 0 && (
              <div className="py-6 text-center text-xs text-muted">
                No matching language found. Try searching by native script or English.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
