import * as React from "react";
import { cn } from "@/lib/utils";

export interface TabItem {
  value: string;
  label: string;
  count?: number;
}

export interface TabsProps {
  items: TabItem[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({
  items,
  value,
  onChange,
  className,
}) => (
  <div
    role="tablist"
    className={cn(
      "inline-flex items-center gap-1 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-1 overflow-x-auto max-w-full",
      className
    )}
  >
    {items.map((item) => {
      const active = item.value === value;
      return (
        <button
          key={item.value}
          type="button"
          role="tab"
          aria-selected={active}
          onClick={() => onChange(item.value)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-[7px] px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]",
            active
              ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          )}
        >
          <span>{item.label}</span>
          {item.count !== undefined && (
            <span
              className={cn(
                "tabular-nums rounded-full px-1.5 py-0.2 text-[10px] font-semibold",
                active
                  ? "bg-indigo-50 text-[#4F46E5] dark:bg-indigo-950/70 dark:text-indigo-300"
                  : "text-[var(--text-muted)]"
              )}
            >
              {item.count}
            </span>
          )}
        </button>
      );
    })}
  </div>
);
