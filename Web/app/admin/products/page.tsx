"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, Copy, PackagePlus, Pencil, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { adminApi } from "@/lib/api";
import { formatDateShort, formatINR, titleCase } from "@/lib/format";
import type { Category, ProductGroup } from "@/types";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { StatusBadge } from "@/components/ui/Badge";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { Card } from "@/components/ui/Card";

export default function AdminProductsPage() {
  const router = useRouter();
  const [products, setProducts] = useState<ProductGroup[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [categorySlug, setCategorySlug] = useState("all");
  const [status, setStatus] = useState("all");
  const [featured, setFeatured] = useState("all");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminApi.getProducts({ search, categorySlug, status, featured });
      setProducts(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load products.");
    } finally {
      setLoading(false);
    }
  }, [search, categorySlug, status, featured]);

  useEffect(() => {
    adminApi.getCategories().then(setCategories).catch(() => undefined);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 250);
    return () => clearTimeout(timer);
  }, [load]);

  const run = async (action: () => Promise<unknown>, message: string) => {
    try {
      await action();
      toast.success(message);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed.");
    }
  };

  const columns: Array<Column<ProductGroup>> = [
    {
      key: "product",
      header: "Product",
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 shrink-0 overflow-hidden border border-zinc-200 bg-zinc-100">
            {row.variants[0]?.images[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={row.variants[0].images[0]} alt={row.name} className="h-full w-full object-cover" />
            ) : null}
          </div>
          <div className="min-w-0">
            <Link href={`/admin/products/${row._id}/edit`} className="block max-w-[220px] truncate text-xs font-semibold text-zinc-950 hover:text-accent">
              {row.name}
            </Link>
            <p className="max-w-[220px] truncate font-mono text-[11px] text-zinc-400">/{row.parentSlug}</p>
          </div>
        </div>
      ),
    },
    {
      key: "brand",
      header: "Brand / Category",
      render: (row) => (
        <span className="text-xs text-zinc-600">
          {row.brand === "MunkAndMurphy" ? "Munk & Murphy" : "CheatXCode"} · {titleCase(row.categorySlug)}
        </span>
      ),
    },
    {
      key: "variants",
      header: "Variants",
      render: (row) => (
        <div className="flex items-center gap-1">
          {row.variants.map((variant) => (
            <span key={variant._id} title={`${variant.colorName} (${variant.sku})`} style={{ backgroundColor: variant.color }} className="h-4 w-4 border border-zinc-300" />
          ))}
          <span className="ml-1 text-[11px] text-zinc-500">{row.variants.length}</span>
        </div>
      ),
    },
    {
      key: "price",
      header: "Price",
      render: (row) => {
        const first = row.variants[0];
        if (!first) return "—";
        return (
          <span className="text-xs font-semibold text-zinc-950">
            {formatINR(first.salePrice)}
            {first.discount > 0 && <span className="ml-1 text-[11px] font-normal text-zinc-400 line-through">{formatINR(first.basePrice)}</span>}
          </span>
        );
      },
    },
    {
      key: "stock",
      header: "Stock",
      render: (row) => {
        const total = row.variants.reduce((sum, variant) => sum + variant.stock.reduce((acc, entry) => acc + entry.stock, 0), 0);
        return <span className={`text-xs font-bold ${total === 0 ? "text-red-600" : total <= 10 ? "text-amber-600" : "text-zinc-950"}`}>{total}</span>;
      },
    },
    { key: "status", header: "Status", render: (row) => <StatusBadge status={row.status} /> },
    { key: "created", header: "Created", render: (row) => <span className="whitespace-nowrap text-xs text-zinc-500">{formatDateShort(row.createdAt)}</span> },
    {
      key: "actions",
      header: "Actions",
      render: (row) => (
        <div className="flex items-center gap-1" onClick={(event) => event.stopPropagation()}>
          <button title="Edit" onClick={() => router.push(`/admin/products/${row._id}/edit`)} className="cursor-pointer rounded p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950">
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button title="Duplicate" onClick={() => void run(() => adminApi.duplicateProduct(row._id), "Product duplicated as draft")} className="cursor-pointer rounded p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950">
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button title="Archive" onClick={() => void run(() => adminApi.setProductStatus(row._id, "archived"), "Product archived")} className="cursor-pointer rounded p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950">
            <Archive className="h-3.5 w-3.5" />
          </button>
          <button
            title="Delete"
            onClick={() => {
              if (window.confirm(`Delete "${row.name}" and all its variants?`)) {
                void run(() => adminApi.deleteProduct(row._id), "Product deleted");
              }
            }}
            className="cursor-pointer rounded p-1.5 text-zinc-500 hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">Catalog</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-zinc-950">Products</h1>
          <p className="mt-1 text-xs text-zinc-500">Manage product groups, color variants, pricing and visibility.</p>
        </div>
        <Button size="sm" onClick={() => router.push("/admin/products/new")}>
          <PackagePlus className="h-4 w-4" /> Add Product
        </Button>
      </div>

      <Card className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Input placeholder="Search name, slug or style..." value={search} onChange={(event) => setSearch(event.target.value)} label={undefined} />
        <Select
          aria-label="Category"
          value={categorySlug}
          onChange={(event) => setCategorySlug(event.target.value)}
          options={[{ value: "all", label: "All Categories" }, ...categories.map((category) => ({ value: category.slug, label: category.name }))]}
        />
        <Select
          aria-label="Status"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          options={[
            { value: "all", label: "All Status" },
            { value: "published", label: "Published" },
            { value: "draft", label: "Draft" },
            { value: "archived", label: "Archived" },
          ]}
        />
        <Select
          aria-label="Featured"
          value={featured}
          onChange={(event) => setFeatured(event.target.value)}
          options={[
            { value: "all", label: "All Products" },
            { value: "featured", label: "Featured Only" },
            { value: "standard", label: "Standard Only" },
          ]}
        />
      </Card>

      {error && <p className="border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</p>}

      {loading ? (
        <TableSkeleton rows={6} cols={7} />
      ) : (
        <DataTable columns={columns} rows={products} rowKey={(row) => row._id} onRowClick={(row) => router.push(`/admin/products/${row._id}/edit`)} emptyMessage="No products match these filters." />
      )}
    </div>
  );
}
