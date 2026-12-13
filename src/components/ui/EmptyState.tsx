import * as React from "react";
import { PackageOpen } from "lucide-react";
import { Button } from "./Button";

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}) => (
  <div className="flex flex-col items-center justify-center rounded-[12px] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-14 text-center">
    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--bg-muted)] text-[var(--text-muted)] mb-3">
      {icon ?? <PackageOpen className="h-5 w-5" />}
    </div>
    <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
    <p className="mt-1 max-w-sm text-xs text-[var(--text-muted)] leading-relaxed">
      {description}
    </p>
    {actionLabel && onAction && (
      <Button size="sm" className="mt-4" onClick={onAction}>
        {actionLabel}
      </Button>
    )}
  </div>
);
