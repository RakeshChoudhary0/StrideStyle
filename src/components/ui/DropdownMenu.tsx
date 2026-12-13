import * as React from "react";
import { cn } from "@/lib/utils";

interface DropdownMenuProps {
  trigger: React.ReactNode;
  children: React.ReactNode;
  align?: "left" | "right";
  className?: string;
}

export const DropdownMenu: React.FC<DropdownMenuProps> = ({
  trigger,
  children,
  align = "right",
  className,
}) => {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div ref={ref} className={cn("relative inline-block", className)}>
      <div
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
      >
        {trigger}
      </div>
      {open && (
        <div
          onClick={() => setOpen(false)}
          className={cn(
            "absolute z-40 mt-1.5 min-w-[180px] rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 shadow-lg",
            align === "right" ? "right-0" : "left-0"
          )}
        >
          {children}
        </div>
      )}
    </div>
  );
};

export const DropdownItem: React.FC<{
  onClick?: () => void;
  danger?: boolean;
  icon?: React.ReactNode;
  children: React.ReactNode;
}> = ({ onClick, danger, icon, children }) => (
  <button
    type="button"
    onClick={(e) => {
      e.stopPropagation();
      onClick?.();
    }}
    className={cn(
      "flex w-full items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-left text-xs font-medium transition-colors cursor-pointer",
      danger
        ? "text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
        : "text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
    )}
  >
    {icon && <span className="shrink-0 opacity-75">{icon}</span>}
    <span className="truncate">{children}</span>
  </button>
);

export const DropdownSeparator: React.FC = () => (
  <div className="my-1 h-px bg-[var(--border-subtle)]" />
);
