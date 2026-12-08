"use client";

import React, { useState, useRef } from "react";
import { HelpCircle, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { getManagerDefaultFormation } from "@/lib/manager-fit";

interface ManagerGuideEntry {
  name: string;
  shortName: string;
  style: string;
  formation: string;
  skills: string;
}

const MANAGER_GUIDE_ENTRIES: ManagerGuideEntry[] = [
  {
    name: "Brian Clough",
    shortName: "Clough",
    style: "Balanced, direct transitions with no-nonsense simplicity.",
    formation: getManagerDefaultFormation("Brian Clough"),
    skills: "Long passing, finishing, pace",
  },
  {
    name: "Pep Guardiola",
    shortName: "Pep",
    style: "Tiki-taka positional play, triangles, and half-space overloads.",
    formation: getManagerDefaultFormation("Pep Guardiola"),
    skills: "Passing, vision, composure, first touch",
  },
  {
    name: "José Mourinho",
    shortName: "Mourinho",
    style: "Compact low block with ruthless vertical counter-attacks.",
    formation: getManagerDefaultFormation("José Mourinho"),
    skills: "Defensive positioning, strength, discipline",
  },
  {
    name: "Ralf Rangnick",
    shortName: "Rangnick",
    style: "High-line 6-second gegenpress and vertical ball-hunting.",
    formation: getManagerDefaultFormation("Ralf Rangnick"),
    skills: "Work rate, stamina, acceleration",
  },
];

export function ManagerGuide({ selectedManager }: { selectedManager?: string }) {
  const [open, setOpen] = useState(false);
  const [activeName, setActiveName] = useState<string>(
    MANAGER_GUIDE_ENTRIES.find((m) => m.name === selectedManager)?.name ||
      MANAGER_GUIDE_ENTRIES[0].name
  );
  const chipRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const activeEntry =
    MANAGER_GUIDE_ENTRIES.find((m) => m.name === activeName) || MANAGER_GUIDE_ENTRIES[0];

  const handleToggle = () => {
    if (!open && selectedManager) {
      const match = MANAGER_GUIDE_ENTRIES.find((m) => m.name === selectedManager);
      if (match) setActiveName(match.name);
    }
    setOpen((prev) => !prev);
  };

  const handleChipKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      const next = (idx + 1) % MANAGER_GUIDE_ENTRIES.length;
      setActiveName(MANAGER_GUIDE_ENTRIES[next].name);
      chipRefs.current[next]?.focus();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      const prev = (idx - 1 + MANAGER_GUIDE_ENTRIES.length) % MANAGER_GUIDE_ENTRIES.length;
      setActiveName(MANAGER_GUIDE_ENTRIES[prev].name);
      chipRefs.current[prev]?.focus();
    }
  };

  return (
    <div data-testid="manager-guide" className="w-full max-w-full">
      <button
        type="button"
        data-testid="manager-guide-toggle"
        aria-expanded={open}
        aria-controls="manager-guide-panel"
        onClick={handleToggle}
        className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-control bg-surface/90 border border-white/15 hover:border-primary/50 text-sm font-bold text-foreground transition-colors motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <HelpCircle className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
        <span>How managers change things</span>
        {open ? (
          <ChevronUp className="w-3.5 h-3.5 text-muted shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-muted shrink-0" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div
          id="manager-guide-panel"
          data-testid="manager-guide-panel"
          className="mt-2 w-full max-w-full rounded-xl bg-surface/95 border border-white/15 p-3 space-y-2.5 shadow-lg overflow-hidden"
        >
          <div
            role="tablist"
            aria-label="Manager tactical guide"
            className="flex flex-wrap gap-1.5"
          >
            {MANAGER_GUIDE_ENTRIES.map((mgr, idx) => {
              const isSelected = mgr.name === activeEntry.name;
              return (
                <button
                  key={mgr.name}
                  ref={(el) => {
                    chipRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  data-testid={`manager-guide-chip-${mgr.shortName.toLowerCase()}`}
                  onClick={() => setActiveName(mgr.name)}
                  onKeyDown={(e) => handleChipKeyDown(e, idx)}
                  className={cn(
                    "min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                    isSelected
                      ? "bg-primary text-slate-950 border-primary"
                      : "bg-surface-2 text-foreground/85 border-white/10 hover:border-white/25"
                  )}
                >
                  {mgr.name}
                </button>
              );
            })}
          </div>

          <div
            role="tabpanel"
            data-testid="manager-guide-details"
            className="text-xs leading-relaxed text-foreground/90 space-y-1 break-words"
          >
            <p>
              <span className="font-bold text-primary">Style:</span> {activeEntry.style}
            </p>
            <p>
              <span className="font-bold text-primary">Preferred formation:</span>{" "}
              {activeEntry.formation}
            </p>
            <p>
              <span className="font-bold text-primary">Key skills:</span> {activeEntry.skills}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
