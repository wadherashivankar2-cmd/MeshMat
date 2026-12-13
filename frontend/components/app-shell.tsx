"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";
import { useDialogFocusTrap } from "@/components/ui/bottom-sheet";
import {
  Home,
  Users,
  Play,
  Target,
  Sparkles,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Settings,
  RotateCcw,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/app-store";
import { useSlowRequestSince } from "@/lib/api";
import { SettingsModal } from "@/components/settings-modal";
import { JoinTeamModal } from "@/components/modals/join-team-modal";
import { ThemeSwitcher } from "@/components/theme-switcher";
import dynamic from "next/dynamic";
import { LanguageSelector } from "@/components/language-selector";

const LightSwitchCord = dynamic(
  () => import("@/components/fx/light-switch-cord").then((m) => m.LightSwitchCord),
  {
    ssr: false,
    loading: () => <div className="w-11 h-11 shrink-0" aria-hidden="true" />,
  }
);
import { CountrySelector } from "@/components/country-selector";
import { Button } from "@/components/ui/button";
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
  const { session, hydrated: authHydrated, loginDemo, refreshSession } = useAuth();
  const { t, language, setLanguage, region, setRegion } = useAppStore();

  const hasTeam = Boolean(authHydrated && session?.team);
  const isHome = pathname === "/" || pathname === "/home";
  const rawTeamName = session?.team?.name?.trim() || "";
  const shortTeamName = rawTeamName.length > 16 ? `${rawTeamName.slice(0, 15)}…` : rawTeamName;

  // Render sidebar at server default (expanded: false) to prevent hydration mismatch
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [joinTeamModalOpen, setJoinTeamModalOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [storageNotice, setStorageNotice] = useState<string | null>(null);
  const slowRequestSince = useSlowRequestSince();
  const [slowElapsedSec, setSlowElapsedSec] = useState<number>(3);
  const [leaveTeamUndo, setLeaveTeamUndo] = useState<{
    teamName: string;
    prevSession: any;
    prevStoreRaw: string | null;
    prevToken: string | null;
    prevPath: string;
  } | null>(null);
  const leaveTeamTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  useDialogFocusTrap(mobileOpen, mobileMenuRef, () => setMobileOpen(false));

  useEffect(() => {
    if (slowRequestSince === null) {
      setSlowElapsedSec(3);
      return;
    }
    const updateElapsed = () => {
      setSlowElapsedSec(Math.max(3, Math.floor((Date.now() - slowRequestSince) / 1000)));
    };
    updateElapsed();
    const id = setInterval(updateElapsed, 500);
    return () => clearInterval(id);
  }, [slowRequestSince]);

  useEffect(() => {
    const onTeamLeft = (ev: Event) => {
      const detail = (ev as CustomEvent).detail;
      if (!detail?.prevSession?.team) return;
      if (leaveTeamTimerRef.current) clearTimeout(leaveTeamTimerRef.current);
      setLeaveTeamUndo(detail);
      leaveTeamTimerRef.current = setTimeout(() => {
        setLeaveTeamUndo(null);
      }, 6000);
    };
    window.addEventListener("meshmat:team-left", onTeamLeft);
    return () => {
      window.removeEventListener("meshmat:team-left", onTeamLeft);
      if (leaveTeamTimerRef.current) clearTimeout(leaveTeamTimerRef.current);
    };
  }, []);

  const handleUndoLeaveTeam = async () => {
    if (!leaveTeamUndo) return;
    if (leaveTeamTimerRef.current) clearTimeout(leaveTeamTimerRef.current);
    const snap = leaveTeamUndo;
    setLeaveTeamUndo(null);
    try {
      if (snap.prevStoreRaw !== null) {
        localStorage.setItem("meshmat:v2:store", snap.prevStoreRaw);
      }
      if (snap.prevToken) {
        localStorage.setItem("meshmat_session_token", snap.prevToken);
      }
    } catch { }
    if (snap.prevSession?.team?.is_demo) {
      try {
        await loginDemo(snap.prevSession.member?.display_name || "Demo Coach");
        if (snap.prevStoreRaw !== null) {
          localStorage.setItem("meshmat:v2:store", snap.prevStoreRaw);
        }
      } catch { }
    }
    await refreshSession();
    router.push(snap.prevPath && snap.prevPath !== "/" ? snap.prevPath : "/squad");
  };

  // Surface storage recovery/migration notice detected before hydration
  useEffect(() => {
    try {
      const preNotice = (window as any).__MESHMAT_STORAGE_NOTICE__;
      if (preNotice) {
        setStorageNotice(preNotice);
        delete (window as any).__MESHMAT_STORAGE_NOTICE__;
      }
    } catch { }
  }, []);

  // Direct URL guard: wait for hydration before redirecting visits to /squad, /simulate, /training, /improve with no team
  useEffect(() => {
    if (mounted && authHydrated && !hasTeam) {
      const isSimulateDemo =
        pathname.startsWith("/simulate") &&
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).get("demo") === "1";
      if (isSimulateDemo) return;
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

  const navItems = [
    { href: "/home", label: t["nav.home"] || t.navHome || "Home", icon: Home },
    { href: "/squad", label: t["nav.squad"] || t.navSquad || "Squad", icon: Users },
    { href: "/simulate", label: t["nav.simulate"] || t.navSimulate || "Simulate", icon: Play },
    { href: "/training", label: t["nav.training"] || t.navTraining || "Training", icon: Target },
    { href: "/improve", label: t["nav.improve"] || t.navImprove || "Improve", icon: Sparkles },
  ];

  const isItemActive = (href: string) => {
    if (href === "/home" || href === "/") {
      return pathname === "/" || pathname === "/home";
    }
    return pathname.startsWith(href);
  };

  const getPageTitle = (path: string): string => {
    if (path === "/" || path === "/home") return t["title.home"] || t.titleHome || "Home";
    if (path.startsWith("/squad")) return t["title.squad"] || t.titleSquad || t.squadTitle || "Squad Board";
    if (path.startsWith("/simulate")) return t["title.simulate"] || t.titleSimulate || t.simulateTitle || "Match Simulator";
    if (path.startsWith("/training")) return t["title.training"] || t.titleTraining || t.drillsTitle || "Training Ground";
    if (path.startsWith("/improve")) return t["title.improve"] || t.titleImprove || "Improve";
    return "MeshMat";
  };

  // Single variable controlling all three width dimensions together
  const sidebarWidth = isCollapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_EXPANDED_WIDTH;

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex min-h-screen w-full bg-background text-foreground">
        {/* Top-center emerald stadium radial glow */}
        <div
          className="pointer-events-none fixed inset-0 z-0"
          style={{
            backgroundImage:
              "radial-gradient(ellipse at 50% 0%, rgba(16,185,129,0.12), transparent 65%)",
          }}
          aria-hidden="true"
        />
        {/* Subtle Architectural Tactical Grid */}
        <div
          className="pointer-events-none fixed inset-0 z-0 opacity-[0.35]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)",
            backgroundSize: "48px 48px, 48px 48px",
          }}
          aria-hidden="true"
        />
        {/* 1. PERSISTENT DESKTOP LEFT SIDEBAR: ONLY SHOWN ON WORKSPACE ROUTES WHEN A TEAM EXISTS */}
        {hasTeam && !isHome && (
          <aside
            className="hidden md:flex flex-col h-screen sticky top-0 border-r border-border bg-surface z-40 shrink-0 overflow-hidden"
            style={{
              width: sidebarWidth,
              minWidth: sidebarWidth,
              maxWidth: sidebarWidth,
              transition: mounted
                ? "width 250ms ease-in-out, min-width 250ms ease-in-out, max-width 250ms ease-in-out"
                : "none",
            }}
          >
            {/* ZONE 1: TOP (Collapse Toggle only) */}
            <div
              className={cn(
                "h-12 flex items-center border-b border-border shrink-0",
                isCollapsed ? "justify-center px-2" : "justify-end px-3"
              )}
            >
              <button
                type="button"
                onClick={toggleSidebar}
                className="p-2 rounded-xl text-muted hover:text-foreground hover:bg-surface-hover transition-colors shrink-0"
                title={isCollapsed ? "Expand sidebar (264px)" : "Collapse sidebar (76px)"}
                aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                {isCollapsed ? (
                  <PanelLeftOpen className="w-4 h-4 text-foreground/80" />
                ) : (
                  <PanelLeftClose className="w-4 h-4 text-foreground/80" />
                )}
              </button>
            </div>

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
                      "relative flex items-center h-[44px] rounded-control transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary group select-none",
                      isCollapsed
                        ? "justify-center w-[48px] mx-auto"
                        : "gap-3 px-3 w-full text-sm font-semibold",
                      active
                        ? cn(
                          "bg-primary/15 text-primary font-bold border border-primary/35 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_4px_14px_rgba(16,185,129,0.15)]",
                          "before:absolute before:left-0 before:top-2 before:bottom-2 before:w-1 before:bg-primary before:rounded-r-md before:shadow-[0_0_8px_rgba(16,185,129,0.8)]"
                        )
                        : "text-muted hover:text-foreground hover:bg-surface-hover hover:border-white/10 border border-transparent"
                    )}
                  >
                    <Icon
                      className={cn(
                        "w-5 h-5 shrink-0 transition-colors",
                        active ? "text-primary" : "text-muted group-hover:text-foreground"
                      )}
                    />
                    {!isCollapsed && (
                      <span className="truncate text-sm">{item.label}</span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </aside>
        )}

        {/* 2. MOBILE (< 640px) MENU SHEET (Language, Country, Theme, Settings, Team) */}
        <AnimatePresence>
          {mobileOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() => setMobileOpen(false)}
                className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm sm:hidden"
              />

              <motion.div
                ref={mobileMenuRef}
                role="dialog"
                aria-modal="true"
                aria-label="Menu"
                tabIndex={-1}
                data-testid="mobile-menu-sheet"
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{ duration: 0.25, ease: "easeOut" }}
                className="fixed inset-x-0 bottom-0 z-50 bg-surface border-t border-border rounded-t-modal shadow-2xl flex flex-col gap-4 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] max-h-[85dvh] overflow-y-auto sm:hidden focus:outline-none"
              >
                <div className="flex items-center justify-between pb-2 border-b border-border">
                  <span className="text-sm font-black tracking-tight text-foreground">
                    {t["nav.menu"] || "Menu"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    className="min-w-[44px] min-h-[44px] rounded-xl text-muted hover:text-foreground hover:bg-surface-hover transition-colors flex items-center justify-center"
                    aria-label="Close menu"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-bold text-muted">{t["settings.theme"] || "Theme"}</span>
                    <ThemeSwitcher />
                  </div>

                  <div className="space-y-1">
                    <span className="text-xs font-bold text-muted">{t["settings.language"] || "Language"}</span>
                    <LanguageSelector value={language} onChange={setLanguage} />
                  </div>

                  <div className="space-y-1">
                    <span className="text-xs font-bold text-muted">{t["settings.country"] || "Country"}</span>
                    <CountrySelector value={region} onChange={setRegion} />
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {hasTeam && !isHome && (
                      <Button
                        variant="outline"
                        onClick={() => {
                          setMobileOpen(false);
                          setJoinTeamModalOpen(true);
                        }}
                        title={rawTeamName}
                        aria-label={`Active team: ${rawTeamName}`}
                        className="min-h-[44px] text-sm font-black justify-center"
                      >
                        <span className="truncate">{shortTeamName}</span>
                      </Button>
                    )}

                    <Button
                      variant="outline"
                      onClick={() => {
                        setMobileOpen(false);
                        setSettingsOpen(true);
                      }}
                      className={cn(
                        "min-h-[44px] text-sm font-bold justify-center gap-2",
                        !(hasTeam && !isHome) && "col-span-2"
                      )}
                    >
                      <Settings className="w-4 h-4" />
                      <span>{t["nav.settings"] || "Settings"}</span>
                    </Button>
                  </div>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* 3. MAIN CONTENT COLUMN: SLIM TOP BAR + FLUID MAIN CONTENT AREA */}
        <div className="flex-1 flex flex-col min-w-0 min-h-screen">
          {/* SLIM TOP BAR (h-14) */}
          <header className="sticky top-0 z-30 h-14 w-full border-b border-border bg-surface flex items-center justify-between gap-2 px-3 md:px-4 shrink-0 shadow-xs">
            {/* Left: MeshMat Logo + Current Page Title */}
            <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
              <Link
                href="/"
                className="logo-lockup group shrink-0 min-w-[44px] min-h-[44px] justify-center sm:min-w-0 sm:min-h-0"
                title="MeshMat Home"
              >
                <div className="logo-lockup-mark bg-gradient-to-br from-primary via-emerald-400 to-accent text-slate-950 font-black text-sm shadow-[0_4px_14px_rgba(16,185,129,0.35)] group-hover:scale-105 transition-transform">
                  M
                </div>
                <span className="font-extrabold text-base leading-none tracking-tight text-foreground hidden sm:inline">
                  MeshMat
                </span>
              </Link>

              {getPageTitle(pathname) !== "MeshMat" && (
                <span className="text-sm sm:text-base font-black leading-none tracking-tight text-foreground truncate min-w-0">
                  {getPageTitle(pathname)}
                </span>
              )}
            </div>

            {/* Right Controls: Mobile Menu (< 640px) + Desktop Controls (>= 640px) + Light-switch Cord */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Desktop Controls (>= 640px): Theme toggle, Enter Team / active team badge, Settings gear */}
              <div className="hidden sm:flex items-center gap-2 shrink-0">
                {/* Theme toggle */}
                <ThemeSwitcher />

                {/* Active team badge: only on workspace routes when a team exists */}
                {hasTeam && !isHome && (
                  <Button
                    variant="outline"
                    size="sm"
                    data-testid="header-team-badge"
                    onClick={() => setJoinTeamModalOpen(true)}
                    title={rawTeamName}
                    aria-label={`Active team: ${rawTeamName}`}
                    className="text-sm px-2.5 sm:px-3.5 font-black whitespace-nowrap shadow-sm min-h-[44px] max-w-[160px]"
                  >
                    <span className="truncate">{shortTeamName}</span>
                  </Button>
                )}

                {/* Settings gear */}
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  title="Settings & Calibration"
                  aria-label="Open settings"
                  className="w-9 h-9 rounded-xl border border-border bg-surface-2 hover:bg-surface-hover hover:border-amber-400/50 transition-colors flex items-center justify-center text-muted hover:text-foreground shrink-0 cursor-pointer"
                >
                  <Settings className="w-4 h-4 text-foreground/80 hover:rotate-45 transition-transform" />
                </button>
              </div>

              {/* Mobile (< 640px) Menu Button */}
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="sm:hidden min-w-[44px] min-h-[44px] rounded-xl border border-border bg-surface-2 text-muted hover:text-foreground transition-colors flex items-center justify-center shrink-0"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>

              {/* Light-switch cord (top-right corner, visible on Home and app shell) */}
              <LightSwitchCord />
            </div>
          </header>

          {/* MAIN CONTENT AREA: Flush on Home (/) for full-height hero; padded on workspace routes */}
          <main
            className={cn(
              "flex-1 w-full min-w-0 max-w-none overflow-x-hidden",
              isHome ? "p-0" : "p-3 md:p-4",
              hasTeam && !isHome && "pb-24 md:pb-4"
            )}
          >
            {children}
          </main>
        </div>

        {/* 4. MOBILE/TABLET (< 768px) FIXED BOTTOM TAB BAR */}
        {hasTeam && !isHome && (
          <nav
            aria-label="Primary mobile navigation"
            className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-white/10 bg-surface/95 backdrop-blur-xl flex items-center justify-around px-1 pb-[env(safe-area-inset-bottom)] shadow-2xl"
          >
            {navItems.map((item) => {
              const active = isItemActive(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex-1 min-h-[52px] flex flex-col items-center justify-center gap-0.5 px-1 py-1 text-xs font-bold transition-colors",
                    active ? "text-primary" : "text-muted hover:text-foreground"
                  )}
                >
                  <Icon className={cn("w-5 h-5 shrink-0", active && "text-primary")} />
                  <span className="truncate max-w-full">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        )}

        {/* Global Settings & Join Team Modals */}
        <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
        <JoinTeamModal isOpen={joinTeamModalOpen} onClose={() => setJoinTeamModalOpen(false)} />

        {/* 3s Cold-Start "Waking Engine" Pill Toast */}
        {slowRequestSince !== null && (
          <div
            role="status"
            aria-live="polite"
            data-testid="waking-engine-toast"
            className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-1.5rem)] inline-flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-slate-950/95 border border-amber-400/50 shadow-2xl backdrop-blur-xl text-xs text-slate-100 animate-in fade-in duration-200"
          >
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
            <span className="font-semibold truncate">
              Waking tactical server (~30s on first visit)...
            </span>
            <span
              data-testid="waking-engine-elapsed"
              className="font-mono font-black tabular-nums text-amber-300 shrink-0"
            >
              {slowElapsedSec}s
            </span>
          </div>
        )}

        {/* Leave Team Undo Toast */}
        {leaveTeamUndo && (
          <div
            role="status"
            data-testid="leave-team-toast"
            className="fixed bottom-16 md:bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-slate-950/95 border border-amber-400/50 shadow-2xl backdrop-blur-xl text-xs text-white transition-all duration-150"
          >
            <span className="font-medium">Left {leaveTeamUndo.teamName}.</span>
            <button
              type="button"
              data-testid="leave-team-undo-btn"
              onClick={() => void handleUndoLeaveTeam()}
              className="min-h-[44px] sm:min-h-0 flex items-center gap-1 px-3 py-1 rounded-lg bg-amber-400 text-slate-950 text-sm font-black hover:bg-amber-300 active:scale-95 transition-all duration-150 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Undo</span>
            </button>
          </div>
        )}

        {/* Storage Recovery / Migration Notice */}
        {storageNotice && (
          <div
            role="status"
            data-testid="storage-recovery-notice"
            className="fixed bottom-16 md:bottom-4 right-4 z-50 max-w-sm rounded-2xl border border-amber-400/50 bg-slate-950/95 text-amber-200 px-4 py-3 text-xs font-medium shadow-2xl flex items-center justify-between gap-3"
          >
            <span>{storageNotice}</span>
            <button
              type="button"
              onClick={() => setStorageNotice(null)}
              aria-label="Dismiss notice"
              className="min-w-[44px] min-h-[44px] rounded-lg hover:bg-white/10 flex items-center justify-center text-amber-300 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </MotionConfig>
  );
}
