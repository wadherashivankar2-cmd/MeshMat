import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "primary" | "accent" | "good" | "warn" | "bad" | "outline";
  size?: "sm" | "md";
}

export function Badge({ className, variant = "default", size = "sm", children, ...props }: BadgeProps) {
  const variantStyles = {
    default: "bg-surface-2 text-foreground border-border",
    primary: "bg-primary-subtle text-primary border-primary/30",
    accent: "bg-accent-subtle text-accent border-accent/30",
    good: "bg-good/15 text-good border-good/30",
    warn: "bg-warn/15 text-warn border-warn/30",
    bad: "bg-bad/15 text-bad border-bad/30",
    outline: "bg-transparent text-foreground border-border",
  }[variant];

  const sizeStyles = {
    sm: "px-2 py-0.5 text-[11px] font-medium leading-normal",
    md: "px-2.5 py-1 text-xs font-semibold leading-normal",
  }[size];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border tracking-wide uppercase font-mono select-none",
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
