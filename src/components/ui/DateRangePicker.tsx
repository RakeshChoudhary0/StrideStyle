import * as React from "react";
import { Calendar } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DateRangePreset } from "@/types";

export interface DateRangePresetPickerProps {
  value: DateRangePreset;
  onChange: (value: DateRangePreset) => void;
  className?: string;
}

const presets: Array<{ value: DateRangePreset; label: string }> = [
  { value: "today", label: "Today" },
  { value: "7d", label: "7D" },
  { value: "30d", label: "30D" },
  { value: "12m", label: "12M" },
];

export const DateRangePresetPicker: React.FC<DateRangePresetPickerProps> = ({
  value,
  onChange,
  className,
}) => (
  <div
    className={cn(
      "inline-flex items-center gap-1 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1",
      className
    )}
  >
    <span className="pl-2 pr-1 text-[var(--text-muted)]">
      <Calendar className="h-3.5 w-3.5" />
    </span>
    {presets.map((p) => {
      const active = value === p.value;
      return (
        <button
          key={p.value}
          type="button"
          onClick={() => onChange(p.value)}
          className={cn(
            "rounded-[6px] px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer",
            active
              ? "bg-[#4F46E5] text-white dark:bg-[#6366F1]"
              : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          )}
        >
          {p.label}
        </button>
      );
    })}
  </div>
);

export interface DateRangeInputProps {
  from: string;
  to: string;
  onFromChange: (val: string) => void;
  onToChange: (val: string) => void;
  className?: string;
}

export const DateRangePicker: React.FC<DateRangeInputProps> = ({
  from,
  to,
  onFromChange,
  onToChange,
  className,
}) => (
  <div className={cn("inline-flex items-center gap-2", className)}>
    <input
      type="date"
      aria-label="From date"
      value={from}
      onChange={(e) => onFromChange(e.target.value)}
      className="h-9 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
    />
    <span className="text-xs text-[var(--text-muted)]">to</span>
    <input
      type="date"
      aria-label="To date"
      value={to}
      onChange={(e) => onToChange(e.target.value)}
      className="h-9 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
    />
  </div>
);
