"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { adminApi } from "@/lib/api";
import { formatDateShort, formatINR } from "@/lib/format";
import type { Coupon } from "@/types";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/ui/Badge";
import { TableSkeleton } from "@/components/ui/Skeleton";

interface CouponFormState {
  code: string;
  description: string;
  type: "percent" | "flat";
  value: number;
  minOrderAmount: number;
  maxDiscountAmount: string;
  usageLimit: number;
  validFrom: string;
  validUntil: string;
  isActive: boolean;
}

function toDateInput(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

const EMPTY: CouponFormState = {
  code: "",
  description: "",
  type: "percent",
  value: 10,
  minOrderAmount: 999,
  maxDiscountAmount: "",
  usageLimit: 100,
  validFrom: "2026-01-01",
  validUntil: "2026-12-31",
  isActive: true,
};

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Coupon | null>(null);
  const [form, setForm] = useState<CouponFormState>(EMPTY);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCoupons(await adminApi.getCoupons());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load coupons.");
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

  const openEdit = (coupon: Coupon) => {
    setEditing(coupon);
    setForm({
      code: coupon.code,
      description: coupon.description,
      type: coupon.type,
      value: coupon.value,
      minOrderAmount: coupon.minOrderAmount,
      maxDiscountAmount: coupon.maxDiscountAmount === null ? "" : String(coupon.maxDiscountAmount),
      usageLimit: coupon.usageLimit,
      validFrom: toDateInput(coupon.validFrom),
      validUntil: toDateInput(coupon.validUntil),
      isActive: coupon.isActive,
    });
    setOpen(true);
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        code: form.code,
        description: form.description,
        type: form.type,
        value: form.value,
        minOrderAmount: form.minOrderAmount,
        maxDiscountAmount: form.maxDiscountAmount === "" ? null : Number(form.maxDiscountAmount),
        usageLimit: form.usageLimit,
        validFrom: new Date(`${form.validFrom}T00:00:00.000Z`).toISOString(),
        validUntil: new Date(`${form.validUntil}T23:59:59.000Z`).toISOString(),
        isActive: form.isActive,
      };
      if (editing) await adminApi.updateCoupon(editing.id, payload);
      else await adminApi.createCoupon(payload);
      toast.success(editing ? "Coupon updated" : "Coupon created");
      setOpen(false);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save coupon.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (coupon: Coupon) => {
    if (!window.confirm(`Delete coupon "${coupon.code}"?`)) return;
    try {
      await adminApi.deleteCoupon(coupon.id);
      toast.success("Coupon deleted");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete coupon.");
    }
  };

  const toggleActive = async (coupon: Coupon) => {
    try {
      await adminApi.updateCoupon(coupon.id, { isActive: !coupon.isActive });
      toast.success(coupon.isActive ? "Coupon deactivated" : "Coupon activated");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update coupon.");
    }
  };

  const columns: Array<Column<Coupon>> = [
    {
      key: "code",
      header: "Coupon",
      render: (row) => (
        <div>
          <p className="font-mono text-xs font-bold text-zinc-950">{row.code}</p>
          <p className="max-w-[220px] truncate text-[11px] text-zinc-400">{row.description || "—"}</p>
        </div>
      ),
    },
    {
      key: "value",
      header: "Discount",
      render: (row) => (
        <span className="text-xs font-semibold text-zinc-950">
          {row.type === "percent" ? `${row.value}%` : formatINR(row.value)}
          {row.maxDiscountAmount ? <span className="ml-1 text-[11px] font-normal text-zinc-400">max {formatINR(row.maxDiscountAmount)}</span> : null}
        </span>
      ),
    },
    { key: "min", header: "Min Order", render: (row) => <span className="text-xs tabular-nums text-zinc-600">{row.minOrderAmount ? formatINR(row.minOrderAmount) : "—"}</span> },
    { key: "usage", header: "Usage", render: (row) => <span className="text-xs tabular-nums text-zinc-600">{row.usageCount}{row.usageLimit > 0 ? ` / ${row.usageLimit}` : ""}</span> },
    { key: "valid", header: "Valid Until", render: (row) => <span className="whitespace-nowrap text-xs text-zinc-500">{formatDateShort(row.validUntil)}</span> },
    { key: "status", header: "Status", render: (row) => <StatusBadge status={row.isActive ? "active" : "inactive"} /> },
    {
      key: "actions",
      header: "Actions",
      render: (row) => (
        <div className="flex items-center gap-1">
          <Button size="sm" variant="outline" onClick={() => void toggleActive(row)}>{row.isActive ? "Pause" : "Activate"}</Button>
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
          <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">Marketing</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-zinc-950">Coupons</h1>
          <p className="mt-1 text-xs text-zinc-500">Percentage and flat discounts validated on the server at checkout.</p>
        </div>
        <Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> Create Coupon</Button>
      </div>

      {error && <p className="border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</p>}
      {loading ? <TableSkeleton rows={4} cols={6} /> : <DataTable columns={columns} rows={coupons} rowKey={(row) => row.id} emptyMessage="No coupons yet." />}

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit Coupon" : "Create Coupon"} maxWidth="max-w-xl">
        <form onSubmit={save} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input id="coupon-code" label="Code" required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="WELCOME10" />
            <Select
              id="coupon-type"
              label="Type"
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value as "percent" | "flat" })}
              options={[
                { value: "percent", label: "Percentage (%)" },
                { value: "flat", label: "Flat amount (₹)" },
              ]}
            />
          </div>
          <Textarea id="coupon-desc" label="Description" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Input id="coupon-value" type="number" min={1} label={form.type === "percent" ? "Value (%)" : "Value (₹)"} required value={form.value} onChange={(e) => setForm({ ...form, value: Number(e.target.value) || 0 })} />
            <Input id="coupon-min" type="number" min={0} label="Min Order (₹)" value={form.minOrderAmount} onChange={(e) => setForm({ ...form, minOrderAmount: Number(e.target.value) || 0 })} />
            <Input id="coupon-max" type="number" min={0} label="Max Discount (₹)" value={form.maxDiscountAmount} onChange={(e) => setForm({ ...form, maxDiscountAmount: e.target.value })} placeholder="No cap" />
            <Input id="coupon-limit" type="number" min={0} label="Usage Limit" value={form.usageLimit} onChange={(e) => setForm({ ...form, usageLimit: Number(e.target.value) || 0 })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input id="coupon-from" type="date" label="Valid From" required value={form.validFrom} onChange={(e) => setForm({ ...form, validFrom: e.target.value })} />
            <Input id="coupon-until" type="date" label="Valid Until" required value={form.validUntil} onChange={(e) => setForm({ ...form, validUntil: e.target.value })} />
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-zinc-700">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} className="accent-zinc-950" />
            Coupon is active
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>{editing ? "Save Changes" : "Create Coupon"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
