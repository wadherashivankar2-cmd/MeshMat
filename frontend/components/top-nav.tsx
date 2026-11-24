"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/app-store";
import { ThemeSwitcher } from "./theme-switcher";
import { DemoRoleSwitcher } from "./demo-role-switcher";
import { LanguageSelector } from "./language-selector";
import { SettingsModal } from "./settings-modal";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Users, Sparkles, Target, Play, LogOut, Menu, X, Settings } from "lucide-react";
import { cn } from "@/lib/utils";

export function TopNav() {
  const pathname = usePathname();
  const { session, logout } = useAuth();
  const { t } = useAppStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Strictly gate workspace navigation tabs until user has entered/launched a team or demo session
  const hasActiveSession = Boolean(session?.team);

  const navItems = [
    { href: "/squad", label: t.navSquad, icon: Users },
    { href: "/improve", label: t.navImprove || "Improve", icon: Sparkles },
    { href: "/training", label: t.navTraining, icon: Target },
    { href: "/simulate", label: t.navSimulate, icon: Play },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-white/10 bg-surface/90 backdrop-blur-xl shadow-lg shadow-black/25">
        <div className="w-[96%] max-w-[1760px] mx-auto px-2 sm:px-6 lg:px-8 h-17 flex items-center justify-between gap-2 sm:gap-4 overflow-x-auto no-scrollbar">
          {/* Left: Brand Identity & Active Team Badge */}
          <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
            <Link href="/" className="flex items-center gap-2.5 group shrink-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-primary via-emerald-400 to-accent flex items-center justify-center text-slate-950 font-black text-sm sm:text-base shadow-[0_4px_16px_rgba(16,185,129,0.35)] group-hover:scale-105 group-hover:shadow-[0_8px_24px_rgba(16,185,129,0.5)] transition-all shrink-0">
                M
              </div>
              <div className="flex flex-col shrink-0">
                <span className="font-extrabold text-base sm:text-lg tracking-tight text-foreground flex items-center gap-1.5 sm:gap-2">
                  MeshMat
                  <span className="text-[10px] sm:text-[11px] font-mono font-bold px-1.5 py-0.2 rounded-md bg-primary-subtle text-primary border border-primary/40">
                    GRAPH
                  </span>
                </span>
              </div>
            </Link>

            {hasActiveSession && session?.team && (
              <div className="hidden sm:flex items-center gap-2 pl-3 border-l border-white/10 shrink-0">
                <span className="text-xs sm:text-sm font-bold text-foreground truncate max-w-[140px] md:max-w-[180px]">
                  {session.team.name}
                </span>
                <Badge variant="primary" size="sm" className="shrink-0 text-[10px] font-mono uppercase">
                  {session.member?.role ?? "Player"}
                </Badge>
              </div>
            )}
          </div>

          {/* Center: Desktop Navigation Tabs (Only rendered if user has launched a team session) */}
          {hasActiveSession && (
            <nav className="hidden md:flex items-center gap-1.5 sm:gap-2 shrink-0">
              {navItems.map((item) => {
                const active = pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-2 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 select-none shrink-0 whitespace-nowrap",
                      active
                        ? "bg-surface-2 text-primary font-black border border-primary/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_4px_16px_rgba(16,185,129,0.22)] -translate-y-0.5"
                        : "text-muted hover:text-foreground hover:bg-white/[0.06] hover:border-amber-400/60 border border-white/10 hover:-translate-y-0.5"
                    )}
                  >
                    <Icon className={cn("w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0", active ? "text-primary" : "text-muted")} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          )}

          {/* Right Action Controls: Role switcher, Language, Theme, Auth, and Pinned Settings */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {hasActiveSession && session?.team?.is_demo && (
              <div className="hidden lg:block shrink-0">
                <DemoRoleSwitcher />
              </div>
            )}

            {/* Quick Language Badge */}
            <div className="shrink-0">
              <LanguageSelector variant="badge" />
            </div>

            {/* Quick Theme Switcher */}
            <div className="hidden xs:block shrink-0">
              <ThemeSwitcher />
            </div>

            {/* Session Action: Leave vs Enter */}
            {hasActiveSession ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => logout()}
                className="text-xs text-muted hover:text-bad px-2 sm:px-3 shrink-0 whitespace-nowrap"
                title="Leave current team session"
              >
                <LogOut className="w-3.5 h-3.5 mr-1 shrink-0" />
                <span className="hidden sm:inline font-bold">{t.navLeave}</span>
              </Button>
            ) : (
              <Link href="/" className="shrink-0">
                <Button variant="primary" size="sm" className="text-xs px-2.5 sm:px-3.5 font-black whitespace-nowrap">
                  <span>Enter Team</span>
                </Button>
              </Link>
            )}

            {/* Pinned Top-Right Settings Gear Button (Always Visible) */}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="p-2 sm:p-2.5 rounded-xl border border-white/15 bg-surface-2 hover:bg-white/[0.08] hover:border-amber-400/60 text-muted hover:text-foreground transition-all duration-200 shrink-0 select-none shadow-sm flex items-center justify-center min-w-[36px] min-h-[36px]"
              title="Settings & Platform Calibration"
              aria-label="Open settings"
            >
              <Settings className="w-4 h-4 text-foreground/80 hover:rotate-45 transition-transform" />
            </button>

            {/* Mobile menu trigger (Only if in an active session) */}
            {hasActiveSession && (
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="md:hidden p-2 rounded-xl border border-white/10 text-muted hover:text-foreground hover:bg-surface-2 min-h-[36px] min-w-[36px] flex items-center justify-center shrink-0"
                aria-label="Toggle navigation menu"
              >
                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            )}
          </div>
        </div>

        {/* Mobile Navigation Drawer (Only when inside active team session) */}
        {hasActiveSession && mobileMenuOpen && (
          <div className="md:hidden border-t border-border bg-surface px-4 py-3 space-y-2 animate-in slide-in-from-top-2">
            {session?.team && (
              <div className="flex items-center justify-between pb-2 border-b border-border/60">
                <span className="text-xs font-semibold text-foreground truncate max-w-[200px]">
                  {session.team.name}
                </span>
                <Badge variant="primary" size="sm">
                  {session.member?.role ?? "Player"}
                </Badge>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2 pt-1">
              {navItems.map((item) => {
                const active = pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center gap-2 p-2.5 rounded-xl text-xs font-medium transition-colors border",
                      active
                        ? "bg-surface-2 text-primary font-bold border-border shadow-sm"
                        : "bg-surface-2/40 text-foreground border-transparent hover:bg-surface-2"
                    )}
                  >
                    <Icon className={cn("w-4 h-4 shrink-0", active ? "text-primary" : "text-muted")} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {/* Global Settings & About Modal */}
      <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  );
}
