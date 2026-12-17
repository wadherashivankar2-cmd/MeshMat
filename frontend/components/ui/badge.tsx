import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "primary" | "accent" | "good" | "warn" | "bad" | "outline";
  size?: "sm" | "md" | "lg";
}

export function Badge({ className, variant = "default", size = "sm", children, ...props }: BadgeProps) {
  const variantStyles = {
    default:
      "bg-surface-2 text-foreground border-border shadow-sm",
    primary:
      "bg-primary-subtle text-primary [[data-theme=light]_&]:text-emerald-800 border-primary/40",
    accent:
      "bg-accent-subtle text-accent border-accent/40",
    good:
      "bg-good/15 text-good border-good/40",
    warn:
      "bg-warn/15 text-warn border-warn/40",
    bad:
      "bg-bad/15 text-bad border-bad/40",
    outline:
      "bg-surface text-foreground border-border",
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
