import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger" | "accent";
  size?: "sm" | "md" | "lg" | "icon";
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", loading = false, disabled, children, ...props }, ref) => {
    const variantStyles = {
      primary:
        "bg-primary text-slate-950 font-bold hover:bg-primary-hover shadow-[0_4px_14px_rgba(16,185,129,0.3)] hover:shadow-[0_8px_24px_-4px_rgba(16,185,129,0.4)] border border-primary/60",
      secondary:
        "bg-surface-2 text-foreground hover:bg-surface-hover border border-white/15 shadow-[0_4px_14px_rgba(0,0,0,0.35)] hover:border-emerald-400/50 hover:shadow-[0_8px_24px_-4px_rgba(16,185,129,0.2)] backdrop-blur-md",
      outline:
        "border border-white/20 bg-surface/60 backdrop-blur-md text-foreground hover:bg-surface hover:border-primary/60 hover:shadow-[0_6px_20px_rgba(16,185,129,0.2)]",
      ghost:
        "bg-transparent text-muted hover:text-foreground hover:bg-surface-2/70 active:bg-surface-2",
      danger:
        "bg-bad/15 text-bad border border-bad/40 hover:bg-bad/25 shadow-sm active:translate-y-[1px]",
      accent:
        "bg-accent text-white font-semibold hover:opacity-95 shadow-[0_4px_14px_rgba(59,130,246,0.35)] hover:shadow-[0_8px_24px_-4px_rgba(59,130,246,0.4)] border border-sky-400/40",
    }[variant];

    const sizeStyles = {
      sm: "h-9 px-3.5 text-xs rounded-lg min-h-[36px]",
      md: "h-11 px-4.5 text-sm rounded-xl min-h-[44px]",
      lg: "h-13 px-6 text-base rounded-xl min-h-[50px] font-bold",
      icon: "h-10 w-10 min-h-[40px] min-w-[40px] rounded-xl p-0 flex items-center justify-center",
    }[size];

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          "inline-flex items-center justify-center font-medium transition-all duration-200 ease-out select-none",
          "hover:-translate-y-0.5 hover:scale-[1.02] active:translate-y-0 active:scale-100",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
          "disabled:pointer-events-none disabled:opacity-50 disabled:transform-none disabled:shadow-none",
          variantStyles,
          sizeStyles,
          className
        )}
        {...props}
      >
        {loading ? (
          <span className="flex items-center gap-2">
            <svg
              className="h-4 w-4 animate-spin text-current"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            <span>Loading...</span>
          </span>
        ) : (
          children
        )}
      </button>
    );
  }
);

Button.displayName = "Button";
