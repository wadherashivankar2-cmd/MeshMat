"use client";

import React, { useState, useEffect, useRef } from "react";
import { MapPin, Search, Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CountryOption {
  id: string;
  name: string;
  flag: string;
  continent: string;
  iconStars: string;
}

export const COUNTRIES_AND_REGIONS: CountryOption[] = [
  { id: "England", name: "England", flag: "🏴󠁧󠁢󠁥󠁮󠁧󠁿", continent: "Europe", iconStars: "Direct Pace • Physical Box Presence" },
  { id: "India", name: "India", flag: "🇮🇳", continent: "Asia", iconStars: "Rapid Counters • Tenacious Pressing" },
  { id: "Spain", name: "Spain", flag: "🇪🇸", continent: "Europe", iconStars: "Positional Triangles • Tiki-Taka Control" },
  { id: "Germany", name: "Germany", flag: "🇩🇪", continent: "Europe", iconStars: "Gegenpressing • Midfield Verticality" },
  { id: "Brazil", name: "Brazil", flag: "🇧🇷", continent: "South America", iconStars: "Dynamic Dribble • Creative Flairs" },
  { id: "Argentina", name: "Argentina", flag: "🇦🇷", continent: "South America", iconStars: "Low-Centre Gravity • Quick Turn" },
  { id: "France", name: "France", flag: "🇫🇷", continent: "Europe", iconStars: "Explosive Wing Transitions • Power" },
  { id: "Italy", name: "Italy", flag: "🇮🇹", continent: "Europe", iconStars: "Zonal Mid-Block • Tactical Rigor" },
  { id: "Portugal", name: "Portugal", flag: "🇵🇹", continent: "Europe", iconStars: "Isolated 1v1 • Box Infiltration" },
  { id: "Netherlands", name: "Netherlands", flag: "🇳🇱", continent: "Europe", iconStars: "Total Football • Fluid Overlaps" },
  { id: "Japan", name: "Japan", flag: "🇯🇵", continent: "Asia", iconStars: "High Synchrony • Compact Shape" },
  { id: "South Korea", name: "South Korea", flag: "🇰🇷", continent: "Asia", iconStars: "Continuous Press • Rapid Break" },
  { id: "USA", name: "United States", flag: "🇺🇸", continent: "North America", iconStars: "High-Tempo Intensity • Direct Width" },
  { id: "Mexico", name: "Mexico", flag: "🇲🇽", continent: "North America", iconStars: "Technical Combinations • Short Passing" },
  { id: "Nigeria", name: "Nigeria", flag: "🇳🇬", continent: "Africa", iconStars: "Direct Verticality • Sprint Duels" },
  { id: "Morocco", name: "Morocco", flag: "🇲🇦", continent: "Africa", iconStars: "Resolute Low Block • Wing Breaks" },
  { id: "Saudi Arabia", name: "Saudi Arabia", flag: "🇸🇦", continent: "Middle East", iconStars: "Possession Retention • Calm Build" },
  { id: "Australia", name: "Australia", flag: "🇦🇺", continent: "Oceania", iconStars: "Aerial Dominance • Second Balls" },
  { id: "Canada", name: "Canada", flag: "🇨🇦", continent: "North America", iconStars: "Channel Runs • Transition Pace" },
  { id: "Colombia", name: "Colombia", flag: "🇨🇴", continent: "South America", iconStars: "Between-Lines Vision • Tempo Shift" },
  { id: "Croatia", name: "Croatia", flag: "🇭🇷", continent: "Europe", iconStars: "Controlled Triangles • Press Resistance" },
  { id: "Uruguay", name: "Uruguay", flag: "🇺🇾", continent: "South America", iconStars: "Duel Tenacity • Forward Urgency" },
  { id: "Egypt", name: "Egypt", flag: "🇪🇬", continent: "Africa", iconStars: "Incisive Channel Cut-Ins • Speed" },
  { id: "Senegal", name: "Senegal", flag: "🇸🇳", continent: "Africa", iconStars: "Central Block Security • Transitions" },
  { id: "Ghana", name: "Ghana", flag: "🇬🇭", continent: "Africa", iconStars: "Dynamic Turnovers • Box Pressure" },
  { id: "Cameroon", name: "Cameroon", flag: "🇨🇲", continent: "Africa", iconStars: "Physical Aerial Edge • Direct Drives" },
  { id: "Turkey", name: "Turkey", flag: "🇹🇷", continent: "Europe", iconStars: "High Press Triggers • Creative Pockets" },
  { id: "Sweden", name: "Sweden", flag: "🇸🇪", continent: "Europe", iconStars: "Organized 4-4-2 • Wide Deliveries" },
  { id: "Norway", name: "Norway", flag: "🇳🇴", continent: "Europe", iconStars: "Direct Line-Breakers • Striker Runs" },
  { id: "Poland", name: "Poland", flag: "🇵🇱", continent: "Europe", iconStars: "Clinical Box Presence • Set-Piece Threat" },
];

interface CountrySelectorProps {
  value?: string;
  onChange?: (country: string) => void;
  className?: string;
  label?: string;
  hideSublines?: boolean;
  compact?: boolean;
}

export function CountrySelector({
  value = "England",
  onChange,
  className,
  label = "Select Country / Continent",
  hideSublines = false,
  compact = false,
}: CountrySelectorProps) {
  const [selectedCountry, setSelectedCountry] = useState<string>(value);
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (value) setSelectedCountry(value);
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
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
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
      setTimeout(() => searchInputRef.current?.focus(), 50);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const activeOption =
    COUNTRIES_AND_REGIONS.find(
      (c) => c.name.toLowerCase() === selectedCountry.toLowerCase() || c.id.toLowerCase() === selectedCountry.toLowerCase()
    ) || COUNTRIES_AND_REGIONS[0];

  const filteredCountries = COUNTRIES_AND_REGIONS.filter((c) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      c.name.toLowerCase().includes(q) ||
      c.continent.toLowerCase().includes(q) ||
      c.iconStars.toLowerCase().includes(q)
    );
  });

  const handleSelect = (country: CountryOption) => {
    setSelectedCountry(country.name);
    onChange?.(country.name);
    setIsOpen(false);
    setSearchQuery("");
  };

  return (
    <div className={cn("relative", compact ? "" : "space-y-1.5", className)} ref={dropdownRef}>
      {!compact && label && (
        <div className="flex items-center justify-between">
          <label className="text-sm font-bold text-foreground flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-primary" />
            <span>{label}</span>
          </label>
          {!hideSublines && (
            <span className="text-xs font-mono font-bold text-primary uppercase tracking-wider">
              {COUNTRIES_AND_REGIONS.length} Regions
            </span>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "w-full rounded-xl border text-left flex items-center justify-between transition-all duration-200 select-none",
          compact
            ? "h-9 px-2.5 text-sm border-white/10 bg-surface-2 hover:bg-white/[0.08]"
            : isOpen
            ? "h-14 px-4 rounded-control border-primary bg-surface-2 ring-2 ring-primary/20 shadow-lg"
            : "h-14 px-4 rounded-control border-white/15 bg-surface-2 hover:bg-white/[0.08] text-foreground"
        )}
      >
        <div className="flex items-center gap-2 truncate">
          <span className={compact ? "text-base shrink-0" : "text-2xl shrink-0"} role="img" aria-label={activeOption.name}>
            {activeOption.flag}
          </span>
          <div className="flex flex-col truncate">
            <span className={cn("font-extrabold text-foreground truncate", compact ? "text-xs" : "text-sm")}>
              {activeOption.name}
            </span>
            {!compact && !hideSublines && (
              <span className="text-xs text-muted truncate">
                {activeOption.continent} — {activeOption.iconStars.replace(" • ", " / ")}
              </span>
            )}
          </div>
        </div>
        <ChevronDown className={cn("w-3.5 h-3.5 text-muted shrink-0 transition-transform", isOpen && "rotate-180")} />
      </button>

      {isOpen && (
        <div className={cn("absolute top-full mt-2 rounded-2xl bg-surface border border-white/15 shadow-2xl backdrop-blur-2xl z-[80] p-3 space-y-2 animate-in fade-in zoom-in-95 duration-150", compact ? "right-0 w-64" : "left-0 right-0")}>
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-3 text-muted" />
            <input
              ref={searchInputRef}
              type="text"
              aria-label="Search country or continent"
              placeholder="Search country, continent, or legend..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 text-xs sm:text-sm rounded-xl bg-surface-2 border border-white/10 text-foreground placeholder:text-muted focus:outline-none focus:border-primary"
            />
          </div>

          <div className="text-xs font-mono text-muted uppercase tracking-wider px-1">
            {filteredCountries.length} Available
          </div>

          <div className="overflow-y-auto max-h-64 space-y-1 pr-1 custom-scrollbar">
            {filteredCountries.map((c) => {
              const isSelected = activeOption.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleSelect(c)}
                  className={cn(
                    "w-full text-left px-3.5 py-2.5 rounded-xl text-xs sm:text-sm flex items-center justify-between transition-all",
                    isSelected
                      ? "bg-primary/15 text-primary font-bold border border-primary/40 shadow-sm"
                      : "hover:bg-white/[0.06] text-foreground border border-transparent"
                  )}
                >
                  <div className="flex items-center gap-3 truncate">
                    <span className="text-xl shrink-0">{c.flag}</span>
                    <div className="flex flex-col truncate">
                      <span className="font-extrabold text-foreground">{c.name}</span>
                      <span className="text-xs text-muted font-normal">{c.continent} — {c.iconStars.replace(" • ", " / ")}</span>
                    </div>
                  </div>
                  {isSelected && <Check className="w-4 h-4 text-primary shrink-0" />}
                </button>
              );
            })}
            {filteredCountries.length === 0 && (
              <div className="py-6 text-center text-xs text-muted">
                No country or continent matches your search.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
