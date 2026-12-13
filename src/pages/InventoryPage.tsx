import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Boxes,
  Check,
  Download,
  IndianRupee,
  PackageX,
  RotateCcw,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { getInventory, updateStock } from "@/services/api";
import { exportToCsv, formatINR, formatNumberIN } from "@/lib/utils";
import type { InventoryRow } from "@/types";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Label } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { SafeImage } from "@/components/ui/SafeImage";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { Tabs } from "@/components/ui/Tabs";
import { ColorSwatch, StockChip } from "@/components/ui/Badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/Table";

export const InventoryPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const initialFilter = (searchParams.get("filter") as "all" | "low" | "out") || "all";
  const [filter, setFilter] = React.useState<"all" | "low" | "out">(initialFilter);
  const [search, setSearch] = React.useState("");
  const [pageIndex, setPageIndex] = React.useState(0);
  const [pageSize, setPageSize] = React.useState(15);

  const [draftEdits, setDraftEdits] = React.useState<Record<string, string>>({});
  const [restockTarget, setRestockTarget] = React.useState<InventoryRow | null>(
    null
  );
  const [restockAddQty, setRestockAddQty] = React.useState("25");

  const { data, isLoading } = useQuery({
    queryKey: ["inventory", { filter, search }],
    queryFn: () => getInventory({ filter, search }),
  });

  const stockMutation = useMutation({
    mutationFn: ({
      variantId,
      size,
      qty,
    }: {
      variantId: string;
      size: string;
      qty: number;
    }) => updateStock(variantId, size, qty),
    onSuccess: (_, vars) => {
      const key = `${vars.variantId}-${vars.size}`;
      setDraftEdits((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Inventory stock updated");
    },
  });

  const rows = data?.rows ?? [];
  const summary = data?.summary ?? {
    totalSkus: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    inventoryValue: 0,
  };

  React.useEffect(() => {
    setPageIndex(0);
  }, [filter, search]);

  const pagedRows = rows.slice(
    pageIndex * pageSize,
    pageIndex * pageSize + pageSize
  );

  const handleFilterChange = (val: string) => {
    const next = val as "all" | "low" | "out";
    setFilter(next);
    if (next === "all") {
      searchParams.delete("filter");
      setSearchParams(searchParams);
    } else {
      setSearchParams({ filter: next });
    }
  };

  const handleExportCsv = () => {
    exportToCsv(
      "stridestyle-inventory.csv",
      rows.map((r) => ({
        SKU: r.sku,
        Product: r.productName,
        Color: r.colorName,
        Size: r.size,
        PriceINR: r.salePrice,
        Stock: r.stock,
        StockValueINR: r.stockValue,
      }))
    );
    toast.success(`Exported ${rows.length} SKUs to CSV`);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Inventory"
        description="Inline SKU-level stock management across all colors and sizes."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={rows.length === 0}
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        }
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-[var(--text-muted)]">Total SKUs</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">
              {formatNumberIN(summary.totalSkus)}
            </p>
          </div>
          <span className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-[var(--bg-muted)] text-[#4F46E5]">
            <Boxes className="h-4 w-4" />
          </span>
        </Card>
        <Card className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-[var(--text-muted)]">Low Stock (≤5)</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-amber-600 dark:text-amber-400">
              {formatNumberIN(summary.lowStockCount)}
            </p>
          </div>
          <span className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
            <AlertTriangle className="h-4 w-4" />
          </span>
        </Card>
        <Card className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-[var(--text-muted)]">Out of Stock</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-red-600 dark:text-red-400">
              {formatNumberIN(summary.outOfStockCount)}
            </p>
          </div>
          <span className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400">
            <PackageX className="h-4 w-4" />
          </span>
        </Card>
        <Card className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-[var(--text-muted)]">Inventory Value</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">
              {formatINR(summary.inventoryValue)}
            </p>
          </div>
          <span className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
            <IndianRupee className="h-4 w-4" />
          </span>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Tabs
          value={filter}
          onChange={handleFilterChange}
          items={[
            { value: "all", label: "All SKUs", count: summary.totalSkus },
            { value: "low", label: "Low Stock", count: summary.lowStockCount },
            { value: "out", label: "Out of Stock", count: summary.outOfStockCount },
          ]}
        />
        <div className="w-full sm:w-72">
          <Input
            placeholder="Search SKU, product, or color..."
            leftIcon={<Search className="h-3.5 w-3.5" />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* SKU Table */}
      {isLoading ? (
        <TableSkeleton rows={8} cols={7} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No matching SKUs"
          description="No inventory rows matched your filter."
          actionLabel="Show All SKUs"
          onAction={() => {
            handleFilterChange("all");
            setSearch("");
          }}
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>SKU</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Color</TableHead>
                <TableHead>Size</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Available Stock</TableHead>
                <TableHead className="text-right">Quick Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pagedRows.map((row) => {
                const key = `${row.variantId}-${row.size}`;
                const draftVal = draftEdits[key];
                const isEdited =
                  draftVal !== undefined && Number(draftVal) !== row.stock;
                const displayVal = draftVal ?? String(row.stock);

                return (
                  <TableRow key={key}>
                    <TableCell className="font-mono text-xs text-[var(--text-secondary)]">
                      {row.sku}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <SafeImage
                          src={row.image}
                          alt={row.productName}
                          className="h-9 w-9 rounded-[6px] shrink-0"
                        />
                        <span className="text-xs font-semibold truncate max-w-[200px]">
                          {row.productName}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 text-xs">
                        <ColorSwatch hex={row.colorHex} name={row.colorName} />
                        <span>{row.colorName}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="rounded bg-[var(--bg-muted)] px-2 py-0.5 font-mono text-xs font-semibold">
                        {row.size}
                      </span>
                    </TableCell>
                    <TableCell>
                      <StockChip stock={row.stock} />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 w-44">
                        <Input
                          type="number"
                          min={0}
                          aria-label={`Stock for ${row.sku}`}
                          value={displayVal}
                          onChange={(e) =>
                            setDraftEdits((prev) => ({
                              ...prev,
                              [key]: e.target.value,
                            }))
                          }
                          className="h-8 w-20 text-xs tabular-nums"
                        />
                        {isEdited && (
                          <>
                            <Button
                              size="sm"
                              className="h-8 px-2"
                              title="Save stock"
                              isLoading={stockMutation.isPending}
                              onClick={() =>
                                stockMutation.mutate({
                                  variantId: row.variantId,
                                  size: row.size,
                                  qty: Math.max(0, Number(draftVal) || 0),
                                })
                              }
                            >
                              <Check className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 px-2"
                              title="Undo change"
                              onClick={() =>
                                setDraftEdits((prev) => {
                                  const next = { ...prev };
                                  delete next[key];
                                  return next;
                                })
                              }
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setRestockTarget(row);
                          setRestockAddQty("25");
                        }}
                      >
                        Restock
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          <Pagination
            pageIndex={pageIndex}
            pageSize={pageSize}
            totalItems={rows.length}
            pageSizeOptions={[15, 30, 50]}
            onPageChange={setPageIndex}
            onPageSizeChange={(next) => {
              setPageSize(next);
              setPageIndex(0);
            }}
          />
        </Card>
      )}

      {/* Quick Restock Dialog */}
      <Dialog
        open={Boolean(restockTarget)}
        onOpenChange={(o) => !o && setRestockTarget(null)}
        title="Quick Restock SKU"
        description={
          restockTarget
            ? `${restockTarget.productName} · ${restockTarget.colorName} (Size ${restockTarget.size})`
            : undefined
        }
        maxWidth="sm"
      >
        {restockTarget && (
          <div className="space-y-4">
            <div className="rounded-[8px] bg-[var(--bg-muted)] p-3 text-xs flex justify-between">
              <span className="text-[var(--text-secondary)]">Current Stock</span>
              <span className="font-semibold tabular-nums">{restockTarget.stock} units</span>
            </div>
            <div>
              <Label htmlFor="restock-qty" required>
                Units to Add
              </Label>
              <Input
                id="restock-qty"
                type="number"
                min={1}
                value={restockAddQty}
                onChange={(e) => setRestockAddQty(e.target.value)}
                className="tabular-nums"
              />
              <p className="mt-1 text-[11px] text-[var(--text-muted)] tabular-nums">
                New stock total:{" "}
                {restockTarget.stock + Math.max(0, Number(restockAddQty) || 0)} units
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setRestockTarget(null)}>
                Cancel
              </Button>
              <Button
                isLoading={stockMutation.isPending}
                onClick={() => {
                  const nextQty =
                    restockTarget.stock + Math.max(0, Number(restockAddQty) || 0);
                  stockMutation.mutate(
                    {
                      variantId: restockTarget.variantId,
                      size: restockTarget.size,
                      qty: nextQty,
                    },
                    { onSuccess: () => setRestockTarget(null) }
                  );
                }}
              >
                Confirm Restock
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
};
