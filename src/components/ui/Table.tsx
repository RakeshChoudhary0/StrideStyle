import * as React from "react";
import { cn } from "@/lib/utils";

export const Table: React.FC<React.TableHTMLAttributes<HTMLTableElement>> = ({
  className,
  ...props
}) => (
  <div className="w-full overflow-x-auto">
    <table
      className={cn("w-full caption-bottom text-sm border-collapse", className)}
      {...props}
    />
  </div>
);

export const TableHeader: React.FC<
  React.HTMLAttributes<HTMLTableSectionElement>
> = ({ className, ...props }) => (
  <thead
    className={cn(
      "bg-[var(--bg-muted)]/70 border-b border-[var(--border-subtle)]",
      className
    )}
    {...props}
  />
);

export const TableBody: React.FC<
  React.HTMLAttributes<HTMLTableSectionElement>
> = ({ className, ...props }) => (
  <tbody
    className={cn("divide-y divide-[var(--border-subtle)]", className)}
    {...props}
  />
);

export const TableRow: React.FC<React.HTMLAttributes<HTMLTableRowElement>> = ({
  className,
  ...props
}) => (
  <tr
    className={cn(
      "transition-colors duration-100 hover:bg-[var(--bg-muted)]/55",
      className
    )}
    {...props}
  />
);

export const TableHead: React.FC<
  React.ThHTMLAttributes<HTMLTableCellElement>
> = ({ className, ...props }) => (
  <th
    className={cn(
      "h-10 px-4 text-left align-middle text-xs font-semibold text-[var(--text-secondary)] whitespace-nowrap",
      className
    )}
    {...props}
  />
);

export const TableCell: React.FC<
  React.TdHTMLAttributes<HTMLTableCellElement>
> = ({ className, ...props }) => (
  <td
    className={cn(
      "px-4 py-3 align-middle text-sm text-[var(--text-primary)]",
      className
    )}
    {...props}
  />
);
