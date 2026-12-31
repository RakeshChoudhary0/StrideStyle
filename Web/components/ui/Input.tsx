"use client";

import * as React from "react";
import { cn } from "@/lib/format";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: string;
  label?: string;
}

export function Input({ error, label, className, id, ...props }: InputProps) {
  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
          {label}
        </label>
      )}
      <input
        id={id}
        {...props}
        className={cn(
          "w-full border bg-surface px-3.5 py-2.5 text-sm text-foreground placeholder:text-text-muted focus:outline-none transition-colors rounded-sm",
          error ? "border-accent-sale focus:border-accent-sale" : "border-border focus:border-foreground",
          className,
        )}
      />
      {error && <p className="text-xs text-accent-sale">{error}</p>}
    </div>
  );
}

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export function Textarea({ label, error, className, id, ...props }: TextareaProps) {
  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
          {label}
        </label>
      )}
      <textarea
        id={id}
        {...props}
        className={cn(
          "w-full border bg-surface px-3.5 py-2.5 text-sm text-foreground placeholder:text-text-muted focus:outline-none transition-colors resize-y rounded-sm",
          error ? "border-accent-sale" : "border-border focus:border-foreground",
          className,
        )}
      />
      {error && <p className="text-xs text-accent-sale">{error}</p>}
    </div>
  );
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: Array<{ value: string; label: string }>;
}

export function Select({ label, options, className, id, ...props }: SelectProps) {
  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
          {label}
        </label>
      )}
      <select
        id={id}
        {...props}
        className={cn(
          "w-full border border-border bg-surface px-3 py-2.5 text-sm text-foreground focus:border-foreground focus:outline-none cursor-pointer rounded-sm",
          className,
        )}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}