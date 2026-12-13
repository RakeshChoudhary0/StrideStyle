import * as React from "react";
import { cn, formatINR } from "@/lib/utils";
import type { OrderStatus, PaymentStatus, ProductStatus } from "@/types";

export type BadgeTone = "success" | "warning" | "danger" | "info" | "neutral" | "indigo";

const toneStyles: Record<BadgeTone, string> = {
  success:
    "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60",
  warning:
    "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60",
  danger:
    "bg-red-50 text-red-700 border-red-200/80 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800/60",
  info:
    "bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60",
  indigo:
    "bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800/60",
  neutral:
    "bg-zinc-100 text-zinc-700 border-zinc-200/80 dark:bg-zinc-800/80 dark:text-zinc-300 dark:border-zinc-700/80",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

export const Badge: React.FC<BadgeProps> = ({
  tone = "neutral",
  className,
  children,
  ...props
}) => (
  <span
    className={cn(
      "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0",
      toneStyles[tone],
      className
    )}
    {...props}
  >
    {children}
  </span>
);

const statusMap: Record<string, { label: string; tone: BadgeTone }> = {
  // Order statuses
  placed: { label: "Placed", tone: "indigo" },
  packed: { label: "Packed", tone: "info" },
  shipped: { label: "Shipped", tone: "warning" },
  delivered: { label: "Delivered", tone: "success" },
  cancelled: { label: "Cancelled", tone: "danger" },
  returned: { label: "Returned", tone: "neutral" },
  // Payment statuses
  pending: { label: "Pending", tone: "warning" },
  paid: { label: "Paid", tone: "success" },
  failed: { label: "Failed", tone: "danger" },
  refunded: { label: "Refunded", tone: "neutral" },
  // Product / category statuses
  published: { label: "Published", tone: "success" },
  draft: { label: "Draft", tone: "warning" },
  archived: { label: "Archived", tone: "neutral" },
  active: { label: "Active", tone: "success" },
  inactive: { label: "Inactive", tone: "neutral" },
  verified: { label: "Verified", tone: "success" },
  unverified: { label: "Unverified", tone: "neutral" },
};

export const StatusBadge: React.FC<{
  status: OrderStatus | PaymentStatus | ProductStatus | "active" | "inactive" | "verified" | "unverified" | string;
  className?: string;
}> = ({ status, className }) => {
  const mapped = statusMap[status] ?? {
    label: status.charAt(0).toUpperCase() + status.slice(1),
    tone: "neutral" as BadgeTone,
  };
  return (
    <Badge tone={mapped.tone} className={className}>
      {mapped.label}
    </Badge>
  );
};

export const StockChip: React.FC<{
  stock: number;
  threshold?: number;
  className?: string;
}> = ({ stock, threshold = 5, className }) => {
  if (stock === 0) {
    return (
      <Badge tone="danger" className={className}>
        Out of stock
      </Badge>
    );
  }
  if (stock <= threshold) {
    return (
      <Badge tone="warning" className={className}>
        Low ({stock})
      </Badge>
    );
  }
  return (
    <Badge tone="success" className={className}>
      In stock ({stock})
    </Badge>
  );
};

export const ColorSwatch: React.FC<{
  hex: string;
  name?: string;
  size?: "sm" | "md";
  active?: boolean;
  onClick?: () => void;
}> = ({ hex, name, size = "sm", active, onClick }) => {
  const dim = size === "sm" ? "h-3.5 w-3.5" : "h-5 w-5";
  const Tag = onClick ? "button" : "span";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      title={name}
      aria-label={name ? `Color ${name}` : undefined}
      className={cn(
        "inline-block rounded-full border border-black/15 dark:border-white/20 shrink-0 transition-transform",
        dim,
        active && "ring-2 ring-[#4F46E5] ring-offset-2 ring-offset-[var(--bg-surface)] scale-110",
        onClick && "cursor-pointer hover:scale-110"
      )}
      style={{ backgroundColor: hex }}
    />
  );
};

export const PriceDisplay: React.FC<{
  salePrice: number;
  basePrice?: number;
  discount?: number;
  compact?: boolean;
  className?: string;
}> = ({ salePrice, basePrice, discount, compact = false, className }) => {
  const showStrike = basePrice !== undefined && basePrice > salePrice;
  return (
    <div className={cn("inline-flex items-baseline gap-1.5 tabular-nums", className)}>
      <span className="font-semibold text-[var(--text-primary)]">
        {formatINR(salePrice)}
      </span>
      {showStrike && (
        <span className="text-xs text-[var(--text-muted)] line-through">
          {formatINR(basePrice)}
        </span>
      )}
      {!compact && discount !== undefined && discount > 0 && (
        <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
          {discount}% off
        </span>
      )}
    </div>
  );
};
