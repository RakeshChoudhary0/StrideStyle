import * as React from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { RowSelectionState } from "@tanstack/react-table";
import {
  Archive,
  Copy,
  Edit,
  LayoutGrid,
  List,
  MoreHorizontal,
  PackagePlus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  bulkUpdateProducts,
  deleteProductGroup,
  duplicateProductGroup,
  getCategories,
  getProducts,
  toggleProductFeatured,
  updateProductStatus,
} from "@/services/api";
import { formatDateShort } from "@/lib/utils";
import type {
  ApparelType,
  GenderType,
  ProductGroupWithVariants,
  ProductStatus,
} from "@/types";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { ConfirmDialog, Dialog } from "@/components/ui/Dialog";
import { DataTable, type DataTableColumnDef } from "@/components/ui/DataTable";
import {
  DropdownItem,
  DropdownMenu,
  DropdownSeparator,
} from "@/components/ui/DropdownMenu";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Label } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { SafeImage } from "@/components/ui/SafeImage";
import { Select } from "@/components/ui/Select";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { Switch } from "@/components/ui/Switch";
import {
  ColorSwatch,
  PriceDisplay,
  StatusBadge,
  StockChip,
} from "@/components/ui/Badge";

export const ProductsPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = React.useState("");
  const [categorySlug, setCategorySlug] = React.useState("all");
  const [gender, setGender] = React.useState<GenderType | "all">("all");
  const [type, setType] = React.useState<ApparelType | "all">("all");
  const [stockStatus, setStockStatus] = React.useState<
    "all" | "in_stock" | "low" | "out"
  >("all");
  const [featured, setFeatured] = React.useState<"all" | "featured" | "standard">("all");
  const [status, setStatus] = React.useState<ProductStatus | "all">("all");
  const [viewMode, setViewMode] = React.useState<"table" | "grid">("table");
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});

  const [deleteTarget, setDeleteTarget] =
    React.useState<ProductGroupWithVariants | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = React.useState(false);
  const [bulkDiscountOpen, setBulkDiscountOpen] = React.useState(false);
  const [discountInput, setDiscountInput] = React.useState("15");

  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: getCategories,
  });

  const { data: products = [], isLoading } = useQuery({
    queryKey: [
      "products",
      { search, categorySlug, gender, type, stockStatus, featured, status },
    ],
    queryFn: () =>
      getProducts({
        search,
        categorySlug,
        gender,
        type,
        stockStatus,
        featured,
        status,
      }),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["products"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    queryClient.invalidateQueries({ queryKey: ["inventory"] });
  };

  const toggleFeaturedMutation = useMutation({
    mutationFn: ({ id, value }: { id: string; value: boolean }) =>
      toggleProductFeatured(id, value),
    onSuccess: () => {
      invalidate();
      toast.success("Featured flag updated");
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: duplicateProductGroup,
    onSuccess: () => {
      invalidate();
      toast.success("Product duplicated as draft");
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => updateProductStatus(id, "archived"),
    onSuccess: () => {
      invalidate();
      toast.success("Product archived");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteProductGroup,
    onSuccess: () => {
      setDeleteTarget(null);
      invalidate();
      toast.success("Product deleted");
    },
  });

  const bulkMutation = useMutation({
    mutationFn: ({
      ids,
      action,
    }: {
      ids: string[];
      action: Parameters<typeof bulkUpdateProducts>[1];
    }) => bulkUpdateProducts(ids, action),
    onSuccess: () => {
      setRowSelection({});
      setBulkDeleteOpen(false);
      setBulkDiscountOpen(false);
      invalidate();
      toast.success("Bulk update applied");
    },
  });

  const selectedIds = Object.keys(rowSelection).filter((k) => rowSelection[k]);

  const columns: DataTableColumnDef<ProductGroupWithVariants>[] = [
    {
      id: "select",
      header: ({ table }) => (
        <Checkbox
          checked={table.getIsAllPageRowsSelected()}
          indeterminate={table.getIsSomePageRowsSelected()}
          onChange={(val) => table.toggleAllPageRowsSelected(val)}
          ariaLabel="Select all products"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onChange={(val) => row.toggleSelected(val)}
          ariaLabel={`Select ${row.original.parent.name}`}
        />
      ),
      enableSorting: false,
    },
    {
      id: "name",
      accessorFn: (row) => row.parent.name,
      header: "Product",
      cell: ({ row }) => {
        const { parent, variants } = row.original;
        const thumb = variants[0]?.images[0];
        return (
          <div className="flex items-center gap-3 min-w-[220px]">
            <SafeImage
              src={thumb}
              alt={parent.name}
              className="h-11 w-11 rounded-[8px] shrink-0"
            />
            <div className="min-w-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  navigate(`/products/${parent._id}/edit`);
                }}
                className="font-semibold text-xs text-[var(--text-primary)] hover:text-[#4F46E5] text-left truncate block max-w-[220px] cursor-pointer"
              >
                {parent.name}
              </button>
              <p className="text-[11px] text-[var(--text-muted)] font-mono truncate max-w-[220px]">
                /{parent.parentSlug}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      id: "category",
      accessorFn: (row) => row.parent.categorySlug,
      header: "Category",
      cell: ({ row }) => (
        <span className="text-xs text-[var(--text-secondary)] capitalize">
          {row.original.parent.categorySlug} · {row.original.parent.gender}
        </span>
      ),
    },
    {
      id: "colors",
      header: "Variants",
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          {row.original.variants.map((v) => (
            <ColorSwatch key={v._id} hex={v.color} name={v.colorName} />
          ))}
        </div>
      ),
    },
    {
      id: "price",
      accessorFn: (row) => row.variants[0]?.salePrice ?? 0,
      header: "Price",
      cell: ({ row }) => {
        const first = row.original.variants[0];
        if (!first) return "—";
        return (
          <PriceDisplay
            salePrice={first.salePrice}
            basePrice={first.basePrice}
            discount={first.discount}
            className="text-xs"
          />
        );
      },
    },
    {
      id: "stock",
      accessorFn: (row) =>
        row.variants.reduce(
          (acc, v) => acc + v.stock.reduce((s, e) => s + e.stock, 0),
          0
        ),
      header: "Total Stock",
      cell: ({ row }) => {
        const totalStock = row.original.variants.reduce(
          (acc, v) => acc + v.stock.reduce((s, e) => s + e.stock, 0),
          0
        );
        const hasLowSize = row.original.variants.some((v) =>
          v.stock.some((e) => e.stock <= 5)
        );
        return (
          <div className="flex items-center gap-2">
            <StockChip stock={totalStock} />
            {totalStock > 5 && hasLowSize && (
              <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400 whitespace-nowrap">
                Low size
              </span>
            )}
          </div>
        );
      },
    },
    {
      id: "featured",
      header: "Featured",
      enableSorting: false,
      cell: ({ row }) => (
        <Switch
          checked={row.original.parent.isFeatured}
          ariaLabel={`Toggle featured for ${row.original.parent.name}`}
          onCheckedChange={(value) =>
            toggleFeaturedMutation.mutate({
              id: row.original.parent._id,
              value,
            })
          }
        />
      ),
    },
    {
      id: "status",
      accessorFn: (row) => row.parent.status,
      header: "Status",
      cell: ({ row }) => <StatusBadge status={row.original.parent.status} />,
    },
    {
      id: "createdAt",
      accessorFn: (row) => row.parent.createdAt.getTime(),
      header: "Created",
      cell: ({ row }) => (
        <span className="text-xs text-[var(--text-secondary)] tabular-nums whitespace-nowrap">
          {formatDateShort(row.original.parent.createdAt)}
        </span>
      ),
    },
    {
      id: "actions",
      header: "",
      enableSorting: false,
      cell: ({ row }) => (
        <DropdownMenu
          trigger={
            <button
              type="button"
              aria-label={`Actions for ${row.original.parent.name}`}
              className="rounded-md p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          }
        >
          <DropdownItem
            icon={<Edit className="h-3.5 w-3.5" />}
            onClick={() => navigate(`/products/${row.original.parent._id}/edit`)}
          >
            Edit Product
          </DropdownItem>
          <DropdownItem
            icon={<Copy className="h-3.5 w-3.5" />}
            onClick={() => duplicateMutation.mutate(row.original.parent._id)}
          >
            Duplicate
          </DropdownItem>
          <DropdownItem
            icon={<Archive className="h-3.5 w-3.5" />}
            onClick={() => archiveMutation.mutate(row.original.parent._id)}
          >
            Archive
          </DropdownItem>
          <DropdownSeparator />
          <DropdownItem
            danger
            icon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={() => setDeleteTarget(row.original)}
          >
            Delete
          </DropdownItem>
        </DropdownMenu>
      ),
    },
  ];

  const clearFilters = () => {
    setSearch("");
    setCategorySlug("all");
    setGender("all");
    setType("all");
    setStockStatus("all");
    setFeatured("all");
    setStatus("all");
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Products"
        description="Manage product groups, color variants, INR pricing, and visibility."
        actions={
          <>
            <div className="inline-flex rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
              <button
                type="button"
                aria-label="Table view"
                onClick={() => setViewMode("table")}
                className={`rounded-[6px] p-1.5 cursor-pointer ${
                  viewMode === "table"
                    ? "bg-[var(--bg-muted)] text-[var(--text-primary)]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                <List className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Grid view"
                onClick={() => setViewMode("grid")}
                className={`rounded-[6px] p-1.5 cursor-pointer ${
                  viewMode === "grid"
                    ? "bg-[var(--bg-muted)] text-[var(--text-primary)]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
            </div>
            <Button size="sm" onClick={() => navigate("/products/new")}>
              <PackagePlus className="h-4 w-4" />
              Add Product
            </Button>
          </>
        }
      />

      {/* Filter Bar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
          <div className="lg:col-span-2">
            <Input
              placeholder="Search name, slug, or color..."
              leftIcon={<Search className="h-3.5 w-3.5" />}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select
            aria-label="Filter by category"
            value={categorySlug}
            onChange={(e) => setCategorySlug(e.target.value)}
            options={[
              { value: "all", label: "All Categories" },
              ...categories.map((c) => ({ value: c.slug, label: c.name })),
            ]}
          />
          <Select
            aria-label="Filter by gender"
            value={gender}
            onChange={(e) => setGender(e.target.value as GenderType | "all")}
            options={[
              { value: "all", label: "All Genders" },
              { value: "mens", label: "Mens" },
              { value: "womens", label: "Womens" },
              { value: "unisex", label: "Unisex" },
            ]}
          />
          <Select
            aria-label="Filter by apparel type"
            value={type}
            onChange={(e) => setType(e.target.value as ApparelType | "all")}
            options={[
              { value: "all", label: "All Types" },
              { value: "Topwear", label: "Topwear" },
              { value: "Bottomwear", label: "Bottomwear" },
            ]}
          />
          <Select
            aria-label="Filter by stock status"
            value={stockStatus}
            onChange={(e) =>
              setStockStatus(e.target.value as "all" | "in_stock" | "low" | "out")
            }
            options={[
              { value: "all", label: "All Stock" },
              { value: "in_stock", label: "In Stock" },
              { value: "low", label: "Low Stock" },
              { value: "out", label: "Has Out of Stock" },
            ]}
          />
          <div className="flex gap-2">
            <Select
              aria-label="Filter by status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ProductStatus | "all")}
              options={[
                { value: "all", label: "All Status" },
                { value: "published", label: "Published" },
                { value: "draft", label: "Draft" },
                { value: "archived", label: "Archived" },
              ]}
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--border-subtle)] text-xs">
          <div className="flex items-center gap-2">
            <span className="text-[var(--text-muted)]">Featured:</span>
            {(["all", "featured", "standard"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFeatured(f)}
                className={`rounded-md px-2.5 py-1 font-medium capitalize cursor-pointer transition-colors ${
                  featured === f
                    ? "bg-[#4F46E5] text-white"
                    : "bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          {(search ||
            categorySlug !== "all" ||
            gender !== "all" ||
            type !== "all" ||
            stockStatus !== "all" ||
            featured !== "all" ||
            status !== "all") && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-medium text-[#4F46E5] hover:underline cursor-pointer"
            >
              Reset all filters
            </button>
          )}
        </div>
      </Card>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-indigo-200 bg-indigo-50/70 px-4 py-2.5 dark:border-indigo-900/60 dark:bg-indigo-950/35">
          <span className="text-xs font-semibold text-indigo-900 dark:text-indigo-200 tabular-nums">
            {selectedIds.length} product{selectedIds.length > 1 ? "s" : ""} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                bulkMutation.mutate({ ids: selectedIds, action: { type: "publish" } })
              }
            >
              Publish
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                bulkMutation.mutate({ ids: selectedIds, action: { type: "archive" } })
              }
            >
              Archive
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                bulkMutation.mutate({
                  ids: selectedIds,
                  action: { type: "featured", value: true },
                })
              }
            >
              Set Featured
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setBulkDiscountOpen(true)}
            >
              Bulk Discount
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => setBulkDeleteOpen(true)}
            >
              Delete
            </Button>
          </div>
        </div>
      )}

      {/* Main List / Grid */}
      {isLoading ? (
        <TableSkeleton rows={7} cols={8} />
      ) : products.length === 0 ? (
        <EmptyState
          title="No matching products"
          description="Try clearing your active search filters or create a new streetwear drop."
          actionLabel="Add Product"
          onAction={() => navigate("/products/new")}
        />
      ) : viewMode === "table" ? (
        <DataTable
          data={products}
          columns={columns}
          getRowId={(row) => row.parent._id}
          enableRowSelection
          rowSelection={rowSelection}
          onRowSelectionChange={setRowSelection}
          onRowClick={(row) => navigate(`/products/${row.parent._id}/edit`)}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {products.map((group) => {
            const first = group.variants[0];
            const totalStock = group.variants.reduce(
              (acc, v) => acc + v.stock.reduce((s, e) => s + e.stock, 0),
              0
            );
            return (
              <Card
                key={group.parent._id}
                className="overflow-hidden flex flex-col cursor-pointer hover:border-indigo-400/70 transition-colors"
                onClick={() => navigate(`/products/${group.parent._id}/edit`)}
              >
                <div className="relative aspect-square bg-[var(--bg-muted)]">
                  <SafeImage
                    src={first?.images[0]}
                    alt={group.parent.name}
                    className="h-full w-full"
                  />
                  <div className="absolute top-2.5 left-2.5">
                    <StatusBadge status={group.parent.status} />
                  </div>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[var(--text-muted)] capitalize">
                        {group.parent.categorySlug} · {group.parent.style}
                      </span>
                      <div className="flex items-center gap-1">
                        {group.variants.map((v) => (
                          <ColorSwatch key={v._id} hex={v.color} name={v.colorName} />
                        ))}
                      </div>
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-[var(--text-primary)] line-clamp-1">
                      {group.parent.name}
                    </h3>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
                    {first && (
                      <PriceDisplay
                        salePrice={first.salePrice}
                        basePrice={first.basePrice}
                        discount={first.discount}
                        className="text-xs"
                      />
                    )}
                    <StockChip stock={totalStock} />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Single Delete Confirm */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete product?"
        description={`This will permanently remove "${deleteTarget?.parent.name}" and all ${deleteTarget?.variants.length ?? 0} color variants.`}
        confirmLabel="Delete Product"
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.parent._id);
        }}
      />

      {/* Bulk Delete Confirm */}
      <ConfirmDialog
        open={bulkDeleteOpen}
        onOpenChange={setBulkDeleteOpen}
        title={`Delete ${selectedIds.length} products?`}
        description="Selected products and all associated variants will be permanently removed from the catalog."
        confirmLabel="Delete Selected"
        isLoading={bulkMutation.isPending}
        onConfirm={() =>
          bulkMutation.mutate({ ids: selectedIds, action: { type: "delete" } })
        }
      />

      {/* Bulk Discount Dialog */}
      <Dialog
        open={bulkDiscountOpen}
        onOpenChange={setBulkDiscountOpen}
        title="Apply Bulk Discount"
        description={`Set a discount percentage across ${selectedIds.length} selected product groups.`}
        maxWidth="sm"
      >
        <div className="space-y-4">
          <div>
            <Label htmlFor="bulk-discount" required>
              Discount Percentage (%)
            </Label>
            <Input
              id="bulk-discount"
              type="number"
              min={0}
              max={80}
              value={discountInput}
              onChange={(e) => setDiscountInput(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setBulkDiscountOpen(false)}
            >
              Cancel
            </Button>
            <Button
              isLoading={bulkMutation.isPending}
              onClick={() => {
                const pct = Math.min(80, Math.max(0, Number(discountInput) || 0));
                bulkMutation.mutate({
                  ids: selectedIds,
                  action: { type: "discount", percent: pct },
                });
              }}
            >
              Apply {discountInput}% Off
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};
