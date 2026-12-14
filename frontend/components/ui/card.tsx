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
  withTopBand = false,
  bandColor,
  withSheen = false,
  interactive = false,
  children,
  style,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        "rounded-card p-4 border border-border bg-surface text-foreground transition-colors duration-200 ease-out relative overflow-hidden",
        interactive && "hover:border-primary/50 cursor-pointer",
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
    <div className={cn("p-2 pb-1 flex flex-col space-y-1.5", className)} {...props}>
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
    <div className={cn("p-2 pt-1", className)} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("p-2 pt-0 flex items-center gap-2", className)} {...props}>
      {children}
    </div>
  );
}
