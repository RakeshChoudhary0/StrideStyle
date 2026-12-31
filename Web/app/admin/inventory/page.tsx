"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { adminApi } from "@/lib/api";
import { formatINR } from "@/lib/format";
import type { InventoryResponse, InventoryRow } from "@/types";
import { StatsCard } from "@/components/admin/StatsCards";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { TableSkeleton } from "@/components/ui/Skeleton";

function InventoryClient() {
  const searchParams = useSearchParams();
  const [data, setData] = useState<InventoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "low" | "out">((searchParams.get("filter") as "all" | "low" | "out") || "all");
  const [drafts, setDrafts] = useState<Record<string, number>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await adminApi.getInventory({ search, filter }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load inventory.");
    } finally {
      setLoading(false);
    }
  }, [search, filter]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 250);
    return () => clearTimeout(timer);
  }, [load]);

  const rowKey = (row: InventoryRow) => `${row.variantId}:${row.size}`;

  const saveRow = async (row: InventoryRow) => {
    const key = rowKey(row);
    const nextStock = drafts[key] ?? row.stock;
    setSavingKey(key);
    try {
      await adminApi.updateStock(row.variantId, row.size, nextStock);
      toast.success(`Stock updated for ${row.sku}`);
      setDrafts((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update stock.");
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">Warehouse</p>
        <h1 className="mt-1 text-2xl font-black tracking-tight text-zinc-950">Inventory</h1>
        <p className="mt-1 text-xs text-zinc-500">Live stock by SKU and size. Orders decrement stock atomically at checkout.</p>
      </div>

      {data && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatsCard title="Total SKUs" value={String(data.summary.totalSkus)} />
          <StatsCard title="Low Stock" value={String(data.summary.lowStockCount)} />
          <StatsCard title="Out of Stock" value={String(data.summary.outOfStockCount)} />
          <StatsCard title="Inventory Value" value={formatINR(data.summary.inventoryValue)} />
        </div>
      )}

      <Card className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
        <Input placeholder="Search product, color or SKU..." value={search} onChange={(event) => setSearch(event.target.value)} />
        <Select
          aria-label="Stock filter"
          value={filter}
          onChange={(event) => setFilter(event.target.value as "all" | "low" | "out")}
          options={[
            { value: "all", label: "All Stock" },
            { value: "low", label: "Low Stock" },
            { value: "out", label: "Out of Stock" },
          ]}
        />
      </Card>

      {error && <p className="border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</p>}

      {loading ? (
        <TableSkeleton rows={8} cols={6} />
      ) : (
        <div className="overflow-x-auto border border-zinc-200 bg-white">
          <table className="w-full min-w-[860px] text-left">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50/70 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3">Value</th>
                <th className="px-4 py-3">Update</th>
              </tr>
            </thead>
            <tbody>
              {(data?.rows ?? []).map((row) => {
                const key = rowKey(row);
                const draft = drafts[key];
                const value = draft ?? row.stock;
                const dirty = draft !== undefined && draft !== row.stock;
                return (
                  <tr key={key} className="border-b border-zinc-100 last:border-b-0 hover:bg-zinc-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-9 shrink-0 overflow-hidden border border-zinc-200 bg-zinc-100">
                          {row.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={row.image} alt={row.productName} className="h-full w-full object-cover" />
                          ) : null}
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-zinc-950">{row.productName}</p>
                          <p className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                            <span style={{ backgroundColor: row.colorHex }} className="inline-block h-2.5 w-2.5 border border-zinc-300" />
                            {row.colorName} · Size {row.size}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-zinc-500">{row.sku}</td>
                    <td className="px-4 py-3 text-xs font-semibold tabular-nums">{formatINR(row.salePrice)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${row.stock === 0 ? "bg-red-50 text-red-700" : row.stock <= 5 ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>
                        {row.stock}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-zinc-600">{formatINR(row.stockValue)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          value={value}
                          onChange={(event) =>
                            setDrafts((prev) => ({ ...prev, [key]: Math.max(0, Number(event.target.value) || 0) }))
                          }
                          aria-label={`Stock for ${row.sku}`}
                          className="w-20 border border-zinc-300 px-2 py-1.5 text-xs tabular-nums focus:border-zinc-950 focus:outline-none"
                        />
                        <Button size="sm" variant={dirty ? "primary" : "outline"} disabled={!dirty} isLoading={savingKey === key} onClick={() => void saveRow(row)}>
                          Save
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {(data?.rows ?? []).length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-xs text-zinc-400">No inventory rows match these filters.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function AdminInventoryPage() {
  return (
    <Suspense fallback={<TableSkeleton rows={8} cols={5} />}>
      <InventoryClient />
    </Suspense>
  );
}
