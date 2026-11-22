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
      primary: "bg-primary text-slate-950 font-semibold hover:bg-primary-hover shadow-sm active:translate-y-[1px]",
      secondary: "bg-surface-2 text-foreground hover:bg-surface-hover border border-border active:translate-y-[1px]",
      outline: "border border-border bg-transparent text-foreground hover:bg-surface active:translate-y-[1px]",
      ghost: "bg-transparent text-muted hover:text-foreground hover:bg-surface active:bg-surface-2",
      danger: "bg-bad/10 text-bad border border-bad/30 hover:bg-bad/20 active:translate-y-[1px]",
      accent: "bg-accent text-white font-medium hover:opacity-90 active:translate-y-[1px]",
    }[variant];

    const sizeStyles = {
      sm: "h-9 px-3 text-xs rounded-md",
      md: "h-11 px-4 text-sm rounded-lg min-h-[44px]",
      lg: "h-13 px-6 text-base rounded-xl min-h-[48px]",
      icon: "h-10 w-10 min-h-[40px] min-w-[40px] rounded-lg p-0 flex items-center justify-center",
    }[size];

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          "inline-flex items-center justify-center font-medium transition-colors select-none",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
          "disabled:pointer-events-none disabled:opacity-50",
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
