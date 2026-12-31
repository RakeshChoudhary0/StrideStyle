"use client";

import * as React from "react";
import { cn } from "@/lib/format";

type Variant = "primary" | "accent" | "outline" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  isLoading?: boolean;
}

const variants: Record<Variant, string> = {
  primary: "bg-primary text-primary-foreground hover:opacity-90 border border-primary",
  accent: "bg-accent text-accent-foreground hover:opacity-90 border border-accent",
  outline: "bg-surface text-foreground border border-border hover:border-foreground",
  ghost: "bg-transparent text-foreground hover:bg-surface-muted border border-transparent",
  danger: "bg-accent-sale text-white hover:opacity-90 border border-accent-sale",
};

const sizes: Record<Size, string> = {
  sm: "px-3 py-1.5 text-xs min-h-9",
  md: "px-4 py-2.5 text-xs min-h-10",
  lg: "px-6 py-3.5 text-sm min-h-11",
};

export function Button({
  variant = "primary",
  size = "md",
  isLoading = false,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled || isLoading}
      className={cn(
        "inline-flex items-center justify-center gap-2 font-semibold uppercase tracking-wider transition-opacity disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer rounded-sm",
        variants[variant],
        sizes[size],
        className,
      )}
    >
      {isLoading && (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </button>
  );
}