"use client";

import React, { useState } from "react";
import { useAppStore } from "@/lib/app-store";

interface CreditsProps {
  variant?: "section" | "footer" | "compact";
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

  if (variant === "compact") {
    return (
      <p
        data-testid="data-credits-section"
        className="pt-2 border-t border-white/10 text-center text-sm text-muted"
      >
        Data fitted to{" "}
        <a
          href={STATSBOMB_URL}
          target="_blank"
          rel="noreferrer"
          className="text-sm underline underline-offset-2 hover:text-foreground transition-colors"
        >
          Hudl StatsBomb Open Data
        </a>
        .
      </p>
    );
  }

  if (variant === "footer") {
    return (
      <footer className="w-full max-w-4xl mx-auto mt-4 pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <a
          href={STATSBOMB_URL}
          target="_blank"
          rel="noreferrer"
          className="min-h-[44px] inline-flex items-center gap-2 text-sm hover:text-foreground transition-colors touch-manipulation"
        >
          {logoAvailable && (
            <span className="partner-badge-box">
              <img
                src="/images/statsbomb-logo.png"
                alt="StatsBomb"
                width={20}
                height={20}
                loading="lazy"
                decoding="async"
                className="w-5 h-5 object-contain"
                onError={() => setLogoAvailable(false)}
              />
            </span>
          )}
          <span className="copy-clamp">{statement}</span>
        </a>
        <span className="font-mono text-sm">{COMPETITIONS_SUMMARY}</span>
      </footer>
    );
  }

  return (
    <div className="space-y-2.5 pt-3 border-t border-border" data-testid="data-credits-section">
      <h3 className="text-sm font-mono font-bold uppercase tracking-wider text-muted">
        {title}
      </h3>
      <div className="p-4 rounded-card bg-surface-2 border border-border space-y-2 text-sm text-muted">
        <a
          href={STATSBOMB_URL}
          target="_blank"
          rel="noreferrer"
          className="min-h-[44px] inline-flex items-center gap-2.5 text-sm text-foreground hover:text-primary transition-colors font-medium touch-manipulation"
        >
          {logoAvailable && (
            <span className="partner-badge-box">
              <img
                src="/images/statsbomb-logo.png"
                alt="StatsBomb"
                width={20}
                height={20}
                loading="lazy"
                decoding="async"
                className="w-5 h-5 object-contain"
                onError={() => setLogoAvailable(false)}
              />
            </span>
          )}
          <span className="copy-clamp">{statement}</span>
        </a>
        <p className="text-sm font-mono text-muted copy-clamp">{COMPETITIONS_SUMMARY}</p>
      </div>
    </div>
  );
}
