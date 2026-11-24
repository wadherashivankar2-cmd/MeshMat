"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/app-store";
import { ThemeSwitcher } from "./theme-switcher";
import { DemoRoleSwitcher } from "./demo-role-switcher";
import { LanguageSelector } from "./language-selector";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Users, AlertTriangle, Target, Play, LogOut, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";

export function TopNav() {
  const pathname = usePathname();
  const { session, logout } = useAuth();
  const { t } = useAppStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { href: "/squad", label: t.navSquad, icon: Users },
    { href: "/struggles", label: t.navStruggles, icon: AlertTriangle },
    { href: "/training", label: t.navTraining, icon: Target },
    { href: "/simulate", label: t.navSimulate, icon: Play },
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/10 bg-surface/90 backdrop-blur-xl shadow-lg shadow-black/25">
      <div className="w-[94%] max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-8 h-17 flex items-center justify-between gap-3">
        {/* Logo & Team indicator */}
        <div className="flex items-center gap-3.5">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary via-emerald-400 to-accent flex items-center justify-center text-slate-950 font-black text-base shadow-[0_4px_16px_rgba(16,185,129,0.35)] group-hover:scale-105 group-hover:shadow-[0_8px_24px_rgba(16,185,129,0.5)] transition-all">
              M
            </div>
            <div className="flex flex-col">
              <span className="font-extrabold text-lg tracking-tight text-foreground flex items-center gap-2">
                MeshMat
                <span className="text-[11px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-primary-subtle text-primary border border-primary/40">
                  GRAPH
                </span>
              </span>
            </div>
          </Link>

          {session?.team && (
            <div className="hidden sm:flex items-center gap-2.5 pl-3.5 border-l border-white/10">
              <span className="text-sm font-bold text-foreground truncate max-w-[180px]">
                {session.team.name}
              </span>
              <Badge variant="primary" size="sm">
                {session.member?.role ?? "Player"}
              </Badge>
            </div>
          )}
        </div>

        {/* Desktop Navigation Tabs */}
        {(session || pathname !== "/") && (
          <nav className="hidden md:flex items-center gap-2">
            {navItems.map((item) => {
              const active = pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all duration-200 select-none",
                    active
                      ? "bg-surface-2 text-primary font-black border border-primary/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_6px_20px_rgba(16,185,129,0.22)] -translate-y-0.5"
                      : "text-muted hover:text-foreground hover:bg-white/[0.06] hover:border-amber-400/75 hover:shadow-[0_12px_28px_-4px_rgba(251,191,36,0.22)] border border-white/10 hover:-translate-y-0.5"
                  )}
                >
                  <Icon className={cn("w-4 h-4", active ? "text-primary" : "text-muted")} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        )}

        {/* Right Action Controls: Role switcher, Language, Theme, Auth */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {session?.team?.is_demo && <DemoRoleSwitcher />}

          <LanguageSelector variant="badge" />

          <ThemeSwitcher />

          {session ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => logout()}
              className="text-xs text-muted hover:text-bad px-2 sm:px-3"
              title="Sign out of current team session"
            >
              <LogOut className="w-3.5 h-3.5 mr-1" />
              <span className="hidden sm:inline">{t.navLeave}</span>
            </Button>
          ) : (
            <Link href="/">
              <Button variant="primary" size="sm" className="text-xs px-2 sm:px-3">
                <span className="hidden xs:inline">Enter Team</span>
                <span className="xs:hidden">Enter</span>
              </Button>
            </Link>
          )}

          {/* Mobile menu trigger */}
          {(session || pathname !== "/") && (
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-1.5 rounded-lg text-muted hover:text-foreground hover:bg-surface-2 min-h-[36px] min-w-[36px] flex items-center justify-center shrink-0"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          )}
        </div>
      </div>

      {/* Mobile Navigation Drawer / Dropdown */}
      {(session || pathname !== "/") && mobileMenuOpen && (
        <div className="md:hidden border-t border-border bg-surface px-4 py-3 space-y-2 animate-in slide-in-from-top-2">
          {session?.team && (
            <div className="flex items-center justify-between pb-2 border-b border-border/60">
              <span className="text-xs font-semibold text-foreground">{session.team.name}</span>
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
                    "flex items-center gap-2 p-2.5 rounded-lg text-xs font-medium transition-colors border",
                    active
                      ? "bg-surface-2 text-primary font-bold border-border shadow-sm"
                      : "bg-surface-2/40 text-foreground border-transparent hover:bg-surface-2"
                  )}
                >
                  <Icon className={cn("w-4 h-4", active ? "text-primary" : "text-muted")} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
