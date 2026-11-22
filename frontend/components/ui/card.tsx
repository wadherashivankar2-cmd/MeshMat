import * as React from "react";
import { cn } from "@/lib/utils";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  withTopBand?: boolean;
  bandColor?: string;
  withSheen?: boolean;
  interactive?: boolean;
}

export function Card({
  className,
  withTopBand = true,
  bandColor,
  withSheen = true,
  interactive = false,
  children,
  style,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-white/15 bg-surface/90 text-foreground backdrop-blur-xl transition-all duration-200 ease-out relative overflow-hidden",
        "shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_12px_32px_rgba(0,0,0,0.45)]",
        interactive && "hover:-translate-y-0.5 hover:border-amber-400/75 hover:shadow-[0_12px_28px_-4px_rgba(251,191,36,0.22)] hover:bg-white/[0.06] cursor-pointer",
        withSheen && "card-metallic",
        withTopBand && "card-band-top",
        className
      )}
      style={{
        ...(bandColor ? { color: bandColor } : {}),
        ...style,
      }}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("p-6 sm:p-7 pb-2.5 flex flex-col space-y-2", className)} {...props}>
      {children}
    </div>
  );
}

export function CardTitle({ className, children, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3 className={cn("font-black text-xl sm:text-2xl leading-snug tracking-tight text-foreground", className)} {...props}>
      {children}
    </h3>
  );
}

export function CardDescription({ className, children, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={cn("text-sm sm:text-base text-muted leading-relaxed", className)} {...props}>
      {children}
    </p>
  );
}

export function CardContent({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("p-6 sm:p-7 pt-3", className)} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("p-6 sm:p-7 pt-0 flex items-center gap-3", className)} {...props}>
      {children}
    </div>
  );
}
