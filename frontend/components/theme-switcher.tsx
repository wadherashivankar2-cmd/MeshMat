"use client";

import React, { useEffect, useState } from "react";
import { Moon, Sun, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { readV2Store, setStoredTheme } from "@/lib/v2-store";

export type Theme = "dark" | "light" | "vibrant";

export function ThemeSwitcher({ className }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>("dark");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const syncFromDomOrStorage = () => {
      const attr = document.documentElement.getAttribute("data-theme") as Theme | null;
      const v2 = readV2Store();
      const saved = attr || v2.theme || (localStorage.getItem("meshmat_theme") as Theme) || "dark";
      if (["dark", "light", "vibrant"].includes(saved)) {
        setTheme(saved as Theme);
        if (!attr) document.documentElement.setAttribute("data-theme", saved);
      }
    };
    syncFromDomOrStorage();
    if (typeof MutationObserver === "undefined") return;
    const observer = new MutationObserver(syncFromDomOrStorage);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  const handleSelect = (newTheme: Theme) => {
    setTheme(newTheme);
    setStoredTheme(newTheme);
    localStorage.setItem("meshmat_theme", newTheme);
    document.documentElement.setAttribute("data-theme", newTheme);
  };

  if (!mounted) {
    return (
      <div className={cn("flex items-center rounded-lg border border-border bg-surface p-0.5", className)}>
        <div className="w-7 h-7" />
      </div>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label="Select theme mode"
      className={cn("flex items-center rounded-lg border border-border bg-surface-2 p-0.5 gap-0.5", className)}
    >
      <button
        type="button"
        role="radio"
        aria-checked={theme === "dark"}
        aria-label="Dark mode"
        onClick={() => handleSelect("dark")}
        className={cn(
          "flex items-center justify-center min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-7 sm:h-7 rounded-md transition-all text-muted hover:text-foreground",
          theme === "dark" && "bg-surface text-primary shadow-sm font-semibold"
        )}
      >
        <Moon className="w-3.5 h-3.5" />
      </button>

      <button
        type="button"
        role="radio"
        aria-checked={theme === "light"}
        aria-label="Light mode"
        onClick={() => handleSelect("light")}
        className={cn(
          "flex items-center justify-center min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-7 sm:h-7 rounded-md transition-all text-muted hover:text-foreground",
          theme === "light" && "bg-surface text-primary shadow-sm font-semibold"
        )}
      >
        <Sun className="w-3.5 h-3.5" />
      </button>

      <button
        type="button"
        role="radio"
        aria-checked={theme === "vibrant"}
        aria-label="Vibrant mode"
        onClick={() => handleSelect("vibrant")}
        className={cn(
          "flex items-center justify-center min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-7 sm:h-7 rounded-md transition-all text-muted hover:text-foreground",
          theme === "vibrant" && "bg-surface text-primary shadow-sm font-semibold"
        )}
      >
        <Sparkles className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
