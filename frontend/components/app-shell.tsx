"use client";

import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Home,
  Users,
  Play,
  Target,
  Sparkles,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  Settings,
  Globe,
  Search,
  Check,
  ChevronDown,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/app-store";
import { api } from "@/lib/api";
import { LANGUAGES, LanguageOption, setStoredLanguage } from "@/lib/languages";
import { SettingsModal } from "@/components/settings-modal";
import { JoinTeamModal } from "@/components/modals/join-team-modal";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { CountrySelector } from "@/components/country-selector";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface AppShellProps {
  children: React.ReactNode;
}

const SIDEBAR_EXPANDED_WIDTH = 264;
const SIDEBAR_COLLAPSED_WIDTH = 76;

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { session, hydrated: authHydrated } = useAuth();
  const { language, setLanguage, region, setRegion, t } = useAppStore();

  const hasTeam = Boolean(session?.team);

  // Render sidebar at server default (expanded: false) to prevent hydration mismatch
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [joinTeamModalOpen, setJoinTeamModalOpen] = useState(false);
  const [languageMenuOpen, setLanguageMenuOpen] = useState(false);
  const [languageSearch, setLanguageSearch] = useState("");
  const [langButtonCoords, setLangButtonCoords] = useState<{ top: number; left: number; right: number; bottom: number; width: number } | null>(null);
  const [mounted, setMounted] = useState(false);

  const desktopLangButtonRef = useRef<HTMLButtonElement>(null);
  const topBarLangButtonRef = useRef<HTMLButtonElement>(null);
  const langPopoverRef = useRef<HTMLDivElement>(null);

  // Direct URL guard: wait for hydration before redirecting visits to /squad, /simulate, /training, /improve with no team
  useEffect(() => {
    if (mounted && authHydrated && !hasTeam) {
      if (
        pathname.startsWith("/squad") ||
        pathname.startsWith("/simulate") ||
        pathname.startsWith("/training") ||
        pathname.startsWith("/improve")
      ) {
        router.replace("/");
      }
    }
  }, [mounted, authHydrated, hasTeam, pathname, router]);

  // Synchronize state before first browser paint
  useIsomorphicLayoutEffect(() => {
    try {
      const saved = localStorage.getItem("meshmat_sidebar_collapsed");
      if (saved !== null) {
        setIsCollapsed(saved === "true");
      }
    } catch {
      // Ignore localStorage access issues
    }
    setMounted(true);
  }, []);

  // Close language popover on click outside or Escape
  useEffect(() => {
    if (!languageMenuOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        langPopoverRef.current &&
        !langPopoverRef.current.contains(target) &&
        desktopLangButtonRef.current &&
        !desktopLangButtonRef.current.contains(target) &&
        topBarLangButtonRef.current &&
        !topBarLangButtonRef.current.contains(target)
      ) {
        setLanguageMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLanguageMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [languageMenuOpen]);

  const toggleSidebar = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("meshmat_sidebar_collapsed", String(next));
      } catch {
        // Ignore localStorage access issues
      }
      return next;
    });
  };

  const openLanguagePopover = (buttonEl: HTMLButtonElement) => {
    const rect = buttonEl.getBoundingClientRect();
    setLangButtonCoords({
      top: rect.top,
      left: rect.left,
      right: rect.right,
      bottom: rect.bottom,
      width: rect.width,
    });
    setLanguageMenuOpen((prev) => !prev);
    setLanguageSearch("");
  };

  const handleSelectLanguage = (langOption: LanguageOption) => {
    setLanguage(langOption.name);
    setStoredLanguage(langOption.name);
    try {
      window.dispatchEvent(
        new CustomEvent("meshmat:language_changed", {
          detail: { language: langOption.name },
        })
      );
    } catch {
      // Ignore dispatch errors
    }
    setLanguageMenuOpen(false);
  };

  const navItems = [
    { href: "/", label: t["nav.home"] || t.navHome || "Home", icon: Home },
    { href: "/squad", label: t["nav.squad"] || t.navSquad || "Squad", icon: Users },
    { href: "/simulate", label: t["nav.simulate"] || t.navSimulate || "Simulate", icon: Play },
    { href: "/training", label: t["nav.training"] || t.navTraining || "Training", icon: Target },
    { href: "/improve", label: t["nav.improve"] || t.navImprove || "Improve", icon: Sparkles },
  ];

  const isItemActive = (href: string) => {
    if (href === "/") {
      return pathname === "/";
    }
    return pathname.startsWith(href);
  };

  const getPageTitle = (path: string): string => {
    if (path === "/") return t["title.home"] || t.titleHome || "Home";
    if (path.startsWith("/squad")) return t["title.squad"] || t.titleSquad || t.squadTitle || "Squad Board";
    if (path.startsWith("/simulate")) return t["title.simulate"] || t.titleSimulate || t.simulateTitle || "Match Simulator";
    if (path.startsWith("/training")) return t["title.training"] || t.titleTraining || t.drillsTitle || "Training Ground";
    if (path.startsWith("/improve")) return t["title.improve"] || t.titleImprove || "Improve";
    return "MeshMat";
  };

  // Find active language display item
  const currentLangOption =
    LANGUAGES.find(
      (l) =>
        l.name.toLowerCase() === language.toLowerCase() ||
        l.id.toLowerCase() === language.toLowerCase()
    ) || LANGUAGES[0];

  // Filtered languages for popover
  const filteredLanguages = LANGUAGES.filter((l) => {
    if (!languageSearch.trim()) return true;
    const q = languageSearch.toLowerCase().trim();
    return (
      l.name.toLowerCase().includes(q) ||
      l.englishName.toLowerCase().includes(q) ||
      l.nativeName.toLowerCase().includes(q) ||
      l.label.toLowerCase().includes(q) ||
      l.id.toLowerCase().includes(q) ||
      l.code.toLowerCase().includes(q)
    );
  });

  // Single variable controlling all three width dimensions together
  const sidebarWidth = isCollapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_EXPANDED_WIDTH;

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground">
      {/* 1. PERSISTENT DESKTOP LEFT SIDEBAR: ONLY SHOWN AFTER TEAM IS ENTERED OR JOINED */}
      {hasTeam && (
        <aside
          className="hidden md:flex flex-col h-screen sticky top-0 border-r border-white/10 bg-surface/95 backdrop-blur-xl z-40 shrink-0 overflow-hidden"
          style={{
            width: sidebarWidth,
            minWidth: sidebarWidth,
            maxWidth: sidebarWidth,
            transition: mounted
              ? "width 250ms ease-in-out, min-width 250ms ease-in-out, max-width 250ms ease-in-out"
              : "none",
          }}
        >
          {/* ZONE 1: TOP (Logo + Toggle) */}
          {!isCollapsed ? (
            /* EXPANDED TOP HEADER */
            <div className="h-16 flex items-center justify-between px-4 border-b border-white/10 shrink-0">
              <Link
                href="/"
                className="flex items-center gap-3 group overflow-hidden"
                title="MeshMat Home"
              >
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary via-emerald-400 to-accent flex items-center justify-center text-slate-950 font-black text-sm shadow-[0_4px_14px_rgba(16,185,129,0.35)] shrink-0 group-hover:scale-105 transition-transform">
                  M
                </div>
                <div className="flex items-center gap-1.5 truncate">
                  <span className="font-extrabold text-base tracking-tight text-foreground">
                    MeshMat
                  </span>
                </div>
              </Link>

              <button
                type="button"
                onClick={toggleSidebar}
                className="p-2 rounded-xl text-muted hover:text-foreground hover:bg-white/10 transition-colors shrink-0"
                title="Collapse sidebar (76px)"
                aria-label="Collapse sidebar"
              >
                <PanelLeftClose className="w-4 h-4 text-foreground/80" />
              </button>
            </div>
          ) : (
            /* COLLAPSED TOP HEADER: Logo centered, toggle button below logo */
            <div className="py-3 px-2 flex flex-col items-center gap-2 border-b border-white/10 shrink-0 group">
              <Link
                href="/"
                className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary via-emerald-400 to-accent flex items-center justify-center text-slate-950 font-black text-base shadow-[0_4px_14px_rgba(16,185,129,0.35)] hover:scale-105 transition-transform shrink-0"
                title="MeshMat Home"
              >
                M
              </Link>

              <button
                type="button"
                onClick={toggleSidebar}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:text-foreground hover:bg-white/10 transition-colors shrink-0"
                title="Expand sidebar (264px)"
                aria-label="Expand sidebar"
              >
                <PanelLeftOpen className="w-4 h-4 text-foreground/80" />
              </button>
            </div>
          )}

          {/* ZONE 2: MIDDLE (Navigation list, scrolls if needed) */}
          <nav className="flex-1 py-3 px-2.5 space-y-1.5 overflow-y-auto custom-scrollbar">
            {navItems.map((item) => {
              const active = isItemActive(item.href);
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  className={cn(
                    "relative flex items-center h-[44px] rounded-[12px] transition-all duration-150 group select-none",
                    isCollapsed
                      ? "justify-center w-[48px] mx-auto"
                      : "gap-3 px-3 w-full text-[14px] font-semibold",
                    active
                      ? cn(
                        "bg-primary/15 text-primary font-bold border border-primary/30 shadow-xs",
                        "before:absolute before:left-0 before:top-2 before:bottom-2 before:w-1 before:bg-primary before:rounded-r-md before:shadow-[0_0_8px_rgba(16,185,129,0.8)]"
                      )
                      : "text-muted hover:text-foreground hover:bg-white/[0.06] border border-transparent"
                  )}
                >
                  <Icon
                    className={cn(
                      "w-5 h-5 shrink-0 transition-colors",
                      active ? "text-primary" : "text-muted group-hover:text-foreground"
                    )}
                  />
                  {!isCollapsed && (
                    <span className="truncate text-[14px]">{item.label}</span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* ZONE 3: BOTTOM (Language + Settings, always fully visible, padding 12px) */}
          <div className="p-3 border-t border-white/10 shrink-0 space-y-2">
            {/* Language Selector Button */}
            <button
              ref={desktopLangButtonRef}
              type="button"
              onClick={(e) => openLanguagePopover(e.currentTarget)}
              title={`Language: ${currentLangOption.label}`}
              aria-label="Select language"
              className={cn(
                "flex items-center h-[44px] rounded-[12px] border border-white/10 bg-surface-2 hover:bg-white/[0.08] hover:border-amber-400/50 transition-colors duration-150 text-muted hover:text-foreground",
                isCollapsed
                  ? "justify-center w-[48px] mx-auto"
                  : "justify-between w-full px-3 text-xs font-semibold"
              )}
            >
              <div className="flex items-center gap-2.5 overflow-hidden">
                <Globe className="w-5 h-5 text-amber-400 shrink-0" />
                {!isCollapsed && (
                  <span className="truncate text-[13px] text-foreground font-medium">
                    {currentLangOption.nativeName}
                  </span>
                )}
              </div>
              {!isCollapsed && (
                <ChevronDown
                  className={cn(
                    "w-3.5 h-3.5 text-muted shrink-0 transition-transform",
                    languageMenuOpen && "rotate-180"
                  )}
                />
              )}
            </button>

            {/* Settings Trigger Button */}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="Settings & Calibration"
              aria-label="Open settings"
              className={cn(
                "flex items-center h-[44px] rounded-[12px] border border-white/10 bg-surface-2 hover:bg-white/[0.08] hover:border-amber-400/50 transition-colors duration-150 text-muted hover:text-foreground",
                isCollapsed
                  ? "justify-center w-[48px] mx-auto"
                  : "gap-2.5 w-full px-3 text-xs font-semibold"
              )}
            >
              <Settings className="w-5 h-5 text-foreground/80 shrink-0 hover:rotate-45 transition-transform" />
              {!isCollapsed && (
                <span className="truncate text-[13px]">{t["nav.settings"] || t.navSettings || "Settings"}</span>
              )}
            </button>
          </div>
        </aside>
      )}

      {/* PORTAL-BASED LANGUAGE SELECTION POPOVER (Positioned to the right of rail in portal) */}
      {mounted &&
        languageMenuOpen &&
        langButtonCoords &&
        createPortal(
          <div
            ref={langPopoverRef}
            style={{
              position: "fixed",
              top: isCollapsed
                ? Math.max(16, Math.min(langButtonCoords.top - 120, window.innerHeight - 380))
                : Math.max(16, langButtonCoords.top - 340),
              left: isCollapsed ? langButtonCoords.right + 12 : langButtonCoords.left,
              width: isCollapsed ? 280 : Math.max(250, langButtonCoords.width),
              zIndex: 99999,
            }}
            className="rounded-2xl bg-surface border border-white/15 shadow-2xl backdrop-blur-2xl p-2.5 flex flex-col space-y-2 animate-in fade-in zoom-in-95 duration-150 text-foreground"
          >
            <div className="flex items-center justify-between px-1 pb-1 border-b border-white/10">
              <span className="text-xs font-bold text-muted uppercase tracking-wider font-mono">
                {t["nav.selectLanguage"] || "Select Language"}
              </span>
              <button
                type="button"
                onClick={() => setLanguageMenuOpen(false)}
                className="text-muted hover:text-foreground p-1 rounded-md"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-muted" />
              <input
                type="text"
                autoFocus
                placeholder={t["nav.searchLanguages"] || "Search languages..."}
                value={languageSearch}
                onChange={(e) => setLanguageSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-surface-2 border border-white/10 text-foreground placeholder:text-muted focus:outline-none focus:border-amber-400"
              />
            </div>

            {/* Scrollable Language List */}
            <div className="overflow-y-auto max-h-64 space-y-0.5 custom-scrollbar pr-0.5">
              {filteredLanguages.map((langOpt) => {
                const isSelected =
                  langOpt.name.toLowerCase() === language.toLowerCase();
                return (
                  <button
                    key={langOpt.id}
                    type="button"
                    onClick={() => handleSelectLanguage(langOpt)}
                    className={cn(
                      "w-full text-left px-2.5 py-1.5 rounded-xl text-xs flex items-center justify-between transition-colors",
                      isSelected
                        ? "bg-amber-400/20 text-amber-300 font-bold border border-amber-400/40"
                        : "hover:bg-white/[0.06] text-foreground"
                    )}
                  >
                    <span className="truncate">
                      <span className="font-bold">{langOpt.nativeName}</span>{" "}
                      <span className="text-[11px] text-muted">
                        ({langOpt.name})
                      </span>
                    </span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}

      {/* 2. MOBILE SLIDE-OVER DRAWER (slide-in from left with smooth animation) */}
      <AnimatePresence>
        {hasTeam && mobileOpen && (
          <>
            {/* Dark Backdrop Overlay */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm md:hidden"
            />

            {/* Slide-over Drawer Content */}
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.25, ease: "easeInOut" }}
              className="fixed inset-y-0 left-0 z-50 w-72 bg-surface border-r border-white/10 shadow-2xl flex flex-col md:hidden p-3.5"
            >
              {/* Drawer Top Header: Logo + Close button */}
              <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-3">
                <Link
                  href="/"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2.5"
                >
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary via-emerald-400 to-accent flex items-center justify-center text-slate-950 font-black text-sm">
                    M
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-extrabold text-base text-foreground">
                      MeshMat
                    </span>
                  </div>
                </Link>
                <button
                  onClick={() => setMobileOpen(false)}
                  className="p-1.5 rounded-lg text-muted hover:text-foreground hover:bg-white/10 transition-colors"
                  aria-label="Close menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Drawer Navigation Links */}
              <nav className="flex-1 space-y-1.5 overflow-y-auto">
                {navItems.map((item) => {
                  const active = isItemActive(item.href);
                  const Icon = item.icon;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "relative flex items-center gap-3 px-3 h-[44px] rounded-[12px] text-[14px] font-semibold transition-colors",
                        active
                          ? "bg-primary/15 text-primary font-bold border border-primary/25 before:absolute before:left-0 before:top-2 before:bottom-2 before:w-1 before:bg-primary before:rounded-r-md"
                          : "text-muted hover:text-foreground hover:bg-white/[0.06] border border-transparent"
                      )}
                    >
                      <Icon
                        className={cn(
                          "w-5 h-5 shrink-0",
                          active ? "text-primary" : "text-muted"
                        )}
                      />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>

              {/* Drawer Bottom Controls */}
              <div className="pt-3 border-t border-white/10 space-y-2">
                <button
                  type="button"
                  onClick={(e) => openLanguagePopover(e.currentTarget)}
                  className="flex items-center justify-between w-full h-[44px] px-3 rounded-[12px] border border-white/10 bg-surface-2 text-xs font-semibold text-muted hover:text-foreground transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <Globe className="w-5 h-5 text-amber-400" />
                    <span className="text-[13px] text-foreground font-medium">
                      {currentLangOption.nativeName}
                    </span>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-muted" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    setSettingsOpen(true);
                  }}
                  className="flex items-center gap-2.5 w-full h-[44px] px-3 rounded-[12px] text-xs font-semibold text-muted hover:text-foreground hover:bg-white/[0.06] border border-white/10 transition-colors"
                >
                  <Settings className="w-5 h-5 text-foreground/80 shrink-0" />
                  <span className="text-[13px]">{t["nav.settings"] || t.navSettings || "Settings"}</span>
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* 3. MAIN CONTENT COLUMN: SLIM TOP BAR + FLUID MAIN CONTENT AREA */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* SLIM TOP BAR (h-14) */}
        <header className="sticky top-0 z-30 h-14 w-full border-b border-white/10 bg-surface/90 backdrop-blur-xl flex items-center justify-between px-3 md:px-4 shrink-0 shadow-xs">
          {/* Left: MeshMat Logo + Mobile Drawer Trigger + Current Page Title (if team active) */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* MeshMat Logo on left */}
            <Link
              href="/"
              className="flex items-center gap-2.5 group shrink-0"
              title="MeshMat Home"
            >
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary via-emerald-400 to-accent flex items-center justify-center text-slate-950 font-black text-sm shadow-[0_4px_14px_rgba(16,185,129,0.35)] shrink-0 group-hover:scale-105 transition-transform">
                M
              </div>
              <span className="font-extrabold text-base tracking-tight text-foreground hidden sm:inline">
                MeshMat
              </span>
            </Link>

            {hasTeam && (
              <>
                <button
                  type="button"
                  onClick={() => setMobileOpen(true)}
                  className="md:hidden p-2 rounded-xl border border-white/10 text-muted hover:text-foreground hover:bg-surface-2 transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center shrink-0"
                  aria-label="Open navigation sidebar"
                >
                  <Menu className="w-4 h-4" />
                </button>
                <div className="flex items-center gap-2 truncate">
                  <h1 className="text-sm sm:text-base font-black tracking-tight text-foreground truncate">
                    {getPageTitle(pathname)}
                  </h1>
                </div>
              </>
            )}
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Language Selector */}
            <button
              ref={topBarLangButtonRef}
              type="button"
              onClick={(e) => openLanguagePopover(e.currentTarget)}
              title={`Language: ${currentLangOption.label}`}
              aria-label="Select language"
              className="h-9 px-2.5 rounded-xl border border-white/10 bg-surface-2 hover:bg-white/[0.08] hover:border-amber-400/50 transition-colors duration-150 text-muted hover:text-foreground flex items-center gap-1.5 text-xs font-semibold"
            >
              <Globe className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="hidden sm:inline text-xs font-medium text-foreground">
                {currentLangOption.nativeName}
              </span>
              <ChevronDown className="w-3 h-3 text-muted" />
            </button>

            {/* Country selector with flag */}
            <CountrySelector
              value={region}
              onChange={(c) => {
                setRegion(c);
                api.setTeamRegion(c).catch(() => { });
              }}
              compact
              hideSublines
            />

            {/* Theme toggle */}
            <ThemeSwitcher />

            {/* Enter Team button */}
            <Button
              variant={hasTeam ? "outline" : "primary"}
              size="sm"
              onClick={() => setJoinTeamModalOpen(true)}
              className="text-xs px-2.5 sm:px-3.5 font-black whitespace-nowrap shadow-sm h-9"
            >
              <span>{t["nav.enterTeam"] || "Enter Team"}</span>
            </Button>

            {/* Settings gear */}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="Settings & Calibration"
              aria-label="Open settings"
              className="w-9 h-9 rounded-xl border border-white/10 bg-surface-2 hover:bg-white/[0.08] hover:border-amber-400/50 transition-colors flex items-center justify-center text-muted hover:text-foreground shrink-0"
            >
              <Settings className="w-4 h-4 text-foreground/80 hover:rotate-45 transition-transform" />
            </button>
          </div>
        </header>

        {/* MAIN CONTENT AREA: Flush on Home (/) for full-height hero; padded on workspace routes */}
        <main className={cn("flex-1 w-full min-w-0 max-w-none overflow-x-hidden", pathname === "/" ? "p-0" : "p-3 md:p-4")}>
          {children}
        </main>
      </div>

      {/* Global Settings & Join Team Modals */}
      <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <JoinTeamModal isOpen={joinTeamModalOpen} onClose={() => setJoinTeamModalOpen(false)} />
    </div>
  );
}
