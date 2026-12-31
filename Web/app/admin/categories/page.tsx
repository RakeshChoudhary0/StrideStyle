"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { adminApi } from "@/lib/api";
import type { Brand, Category } from "@/types";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/ui/Badge";
import { TableSkeleton } from "@/components/ui/Skeleton";

interface CategoryFormState {
  name: string;
  slug: string;
  description: string;
  image: string;
  brand: string;
  status: "active" | "inactive";
  sortOrder: number;
}

const EMPTY: CategoryFormState = {
  name: "",
  slug: "",
  description: "",
  image: "",
  brand: "",
  status: "active",
  sortOrder: 0,
};

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState<CategoryFormState>(EMPTY);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCategories(await adminApi.getCategories());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load categories.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY);
    setOpen(true);
  };

  const openEdit = (category: Category) => {
    setEditing(category);
    setForm({
      name: category.name,
      slug: category.slug,
      description: category.description,
      image: category.image,
      brand: category.brand ?? "",
      status: category.status,
      sortOrder: category.sortOrder,
    });
    setOpen(true);
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        slug: form.slug || undefined,
        description: form.description,
        image: form.image,
        brand: (form.brand || null) as Brand | null,
        status: form.status,
        sortOrder: form.sortOrder,
      };
      if (editing) await adminApi.updateCategory(editing.id, payload);
      else await adminApi.createCategory(payload);
      toast.success(editing ? "Category updated" : "Category created");
      setOpen(false);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save category.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (category: Category) => {
    if (!window.confirm(`Delete category "${category.name}"?`)) return;
    try {
      await adminApi.deleteCategory(category.id);
      toast.success("Category deleted");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete category.");
    }
  };

  const columns: Array<Column<Category>> = [
    {
      key: "name",
      header: "Category",
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 shrink-0 overflow-hidden border border-zinc-200 bg-zinc-100">
            {row.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={row.image} alt={row.name} className="h-full w-full object-cover" />
            ) : null}
          </div>
          <div>
            <p className="text-xs font-semibold text-zinc-950">{row.name}</p>
            <p className="font-mono text-[11px] text-zinc-400">/{row.slug}</p>
          </div>
        </div>
      ),
    },
    { key: "brand", header: "Brand", render: (row) => <span className="text-xs text-zinc-600">{row.brand === "MunkAndMurphy" ? "Munk & Murphy" : row.brand === "CheatXCode" ? "CheatXCode" : "All brands"}</span> },
    { key: "products", header: "Products", render: (row) => <span className="text-xs font-semibold tabular-nums">{row.productCount}</span> },
    { key: "order", header: "Order", render: (row) => <span className="text-xs tabular-nums text-zinc-500">{row.sortOrder}</span> },
    { key: "status", header: "Status", render: (row) => <StatusBadge status={row.status} /> },
    {
      key: "actions",
      header: "Actions",
      render: (row) => (
        <div className="flex items-center gap-1">
          <button type="button" title="Edit" onClick={() => openEdit(row)} className="cursor-pointer rounded p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950">
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button type="button" title="Delete" onClick={() => void remove(row)} className="cursor-pointer rounded p-1.5 text-zinc-500 hover:bg-red-50 hover:text-red-600">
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
          <h1 className="mt-1 text-2xl font-black tracking-tight text-zinc-950">Categories</h1>
          <p className="mt-1 text-xs text-zinc-500">Organize products into departments and brand collections.</p>
        </div>
        <Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> Add Category</Button>
      </div>

      {error && <p className="border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</p>}
      {loading ? <TableSkeleton rows={5} cols={5} /> : <DataTable columns={columns} rows={categories} rowKey={(row) => row.id} emptyMessage="No categories yet." />}

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit Category" : "New Category"}>
        <form onSubmit={save} className="space-y-4">
          <Input id="cat-name" label="Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="T-Shirts" />
          <Input id="cat-slug" label="Slug (optional)" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="auto-generated" />
          <Textarea id="cat-desc" label="Description" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <Input id="cat-image" label="Image URL" value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} placeholder="https://..." />
          <div className="grid grid-cols-3 gap-3">
            <Select
              id="cat-brand"
              label="Brand"
              value={form.brand}
              onChange={(e) => setForm({ ...form, brand: e.target.value })}
              options={[
                { value: "", label: "All brands" },
                { value: "MunkAndMurphy", label: "Munk & Murphy" },
                { value: "CheatXCode", label: "CheatXCode" },
              ]}
            />
            <Select
              id="cat-status"
              label="Status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as "active" | "inactive" })}
              options={[
                { value: "active", label: "Active" },
                { value: "inactive", label: "Inactive" },
              ]}
            />
            <Input id="cat-order" type="number" label="Sort Order" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) || 0 })} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>{editing ? "Save Changes" : "Create Category"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
