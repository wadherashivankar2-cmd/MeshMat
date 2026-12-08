import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "primary" | "accent" | "good" | "warn" | "bad" | "outline";
  size?: "sm" | "md" | "lg";
}

export function Badge({ className, variant = "default", size = "sm", children, ...props }: BadgeProps) {
  const variantStyles = {
    default:
      "bg-surface-2 text-foreground border-white/20 shadow-sm hover:border-white/40",
    primary:
      "bg-primary-subtle text-primary border-primary/50 shadow-[0_0_14px_rgba(16,185,129,0.25)] hover:border-primary/80",
    accent:
      "bg-accent-subtle text-accent border-accent/50 shadow-[0_0_14px_rgba(59,130,246,0.25)] hover:border-accent/80",
    good:
      "bg-good/20 text-good border-good/50 shadow-[0_0_14px_rgba(16,185,129,0.25)] hover:border-good/80",
    warn:
      "bg-warn/20 text-warn border-warn/50 shadow-[0_0_14px_rgba(245,158,11,0.25)] hover:border-warn/80",
    bad:
      "bg-bad/20 text-bad border-bad/50 shadow-[0_0_14px_rgba(239,68,68,0.25)] hover:border-bad/80",
    outline:
      "bg-surface/70 backdrop-blur-md text-foreground border-white/25 hover:border-primary/60",
  }[variant];

  const sizeStyles = {
    sm: "px-2.5 py-0.5 text-xs font-bold leading-normal",
    md: "px-3.5 py-1 text-xs sm:text-sm font-bold leading-normal",
    lg: "px-4 py-1.5 text-sm sm:text-base font-black leading-normal",
  }[size];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-badge border tracking-wide uppercase font-mono select-none transition-all duration-200 backdrop-blur-md shadow-sm",
        "hover:-translate-y-0.5 hover:scale-105",
        variantStyles,
        sizeStyles,
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
