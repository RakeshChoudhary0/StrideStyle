import * as React from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Package, Search, ShoppingBag, User, X } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { globalSearch } from "@/services/api";
import { formatINR } from "@/lib/utils";
import { SafeImage } from "@/components/ui/SafeImage";
import { StatusBadge } from "@/components/ui/Badge";

export const CommandPalette: React.FC = () => {
  const { commandPaletteOpen, setCommandPaletteOpen } = useAppStore();
  const [query, setQuery] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  React.useEffect(() => {
    if (commandPaletteOpen) {
      setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setQuery("");
    }
  }, [commandPaletteOpen]);

  React.useEffect(() => {
    if (!commandPaletteOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCommandPaletteOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [commandPaletteOpen, setCommandPaletteOpen]);

  const { data, isFetching } = useQuery({
    queryKey: ["globalSearch", query],
    queryFn: () => globalSearch(query),
    enabled: commandPaletteOpen,
  });

  if (!commandPaletteOpen) return null;

  const go = (path: string) => {
    setCommandPaletteOpen(false);
    navigate(path);
  };

  const hasResults =
    (data?.products.length ?? 0) > 0 ||
    (data?.orders.length ?? 0) > 0 ||
    (data?.customers.length ?? 0) > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/55 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setCommandPaletteOpen(false);
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Global search"
    >
      <div className="w-full max-w-xl rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
          <Search className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products, order IDs (e.g. SS-2401), or customers..."
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(false)}
            className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-muted)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3">
          {isFetching && !data ? (
            <div className="p-6 text-center text-xs text-[var(--text-muted)]">
              Searching catalog and records...
            </div>
          ) : !hasResults ? (
            <div className="p-8 text-center text-xs text-[var(--text-muted)]">
              No matching products, orders, or customers found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <>
              {data && data.products.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
                    Products
                  </p>
                  {data.products.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => go(`/products/${p.id}/edit`)}
                      className="flex w-full items-center gap-3 rounded-[8px] px-2.5 py-2 text-left hover:bg-[var(--bg-muted)] transition-colors cursor-pointer"
                    >
                      <SafeImage
                        src={p.image}
                        alt={p.name}
                        className="h-8 w-8 rounded-[6px] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                          {p.name}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {p.subtitle}
                        </p>
                      </div>
                      <Package className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                    </button>
                  ))}
                </div>
              )}

              {data && data.orders.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
                    Orders
                  </p>
                  {data.orders.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => go(`/orders/${o.id}`)}
                      className="flex w-full items-center justify-between gap-3 rounded-[8px] px-2.5 py-2 text-left hover:bg-[var(--bg-muted)] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ShoppingBag className="h-4 w-4 text-[#4F46E5] shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold font-mono text-[var(--text-primary)]">
                            #{o.id}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)] truncate">
                            {o.customerName}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-medium tabular-nums">
                          {formatINR(o.amount)}
                        </span>
                        <StatusBadge status={o.status} />
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {data && data.customers.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
                    Customers
                  </p>
                  {data.customers.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => go(`/customers/${c.id}`)}
                      className="flex w-full items-center gap-3 rounded-[8px] px-2.5 py-2 text-left hover:bg-[var(--bg-muted)] transition-colors cursor-pointer"
                    >
                      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--bg-muted)] text-[var(--text-secondary)] shrink-0">
                        <User className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                          {c.name}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {c.email} · {c.phone}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
