"use client";

import React, { useState } from "react";
import { useAppStore } from "@/lib/app-store";

interface CreditsProps {
  variant?: "section" | "footer";
}

const STATSBOMB_URL = "https://github.com/statsbomb/open-data";
const COMPETITIONS_SUMMARY =
  "264 matches — FIFA World Cup 2022, FIFA World Cup 2018, UEFA Euro 2024, UEFA Euro 2020, 1. Bundesliga 2023/24";

export function Credits({ variant = "section" }: CreditsProps) {
  const { t } = useAppStore();
  const [logoAvailable, setLogoAvailable] = useState(true);
  const statement =
    t["credits.statement"] ||
    "Engine fitted to StatsBomb open data. Data provided by StatsBomb.";
  const title = t["credits.title"] || "Data and credits";

  if (variant === "footer") {
    return (
      <footer className="w-full max-w-4xl mx-auto mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
        <a
          href={STATSBOMB_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 hover:text-foreground transition-colors"
        >
          {logoAvailable && (
            <img
              src="/images/statsbomb-logo.png"
              alt="StatsBomb"
              width={64}
              height={16}
              loading="lazy"
              decoding="async"
              className="h-4 w-auto object-contain"
              onError={() => setLogoAvailable(false)}
            />
          )}
          <span>{statement}</span>
        </a>
        <span className="font-mono text-[10px] opacity-80">{COMPETITIONS_SUMMARY}</span>
      </footer>
    );
  }

  return (
    <div className="space-y-2.5 pt-3 border-t border-white/10" data-testid="data-credits-section">
      <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-muted">
        {title}
      </h3>
      <div className="p-4 rounded-2xl bg-surface-2 border border-white/10 space-y-2 text-xs text-muted">
        <a
          href={STATSBOMB_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2.5 text-foreground hover:text-primary transition-colors font-medium"
        >
          {logoAvailable && (
            <img
              src="/images/statsbomb-logo.png"
              alt="StatsBomb"
              width={80}
              height={20}
              loading="lazy"
              decoding="async"
              className="h-5 w-auto object-contain"
              onError={() => setLogoAvailable(false)}
            />
          )}
          <span>{statement}</span>
        </a>
        <p className="text-[11px] font-mono text-muted/90">{COMPETITIONS_SUMMARY}</p>
      </div>
    </div>
  );
}
