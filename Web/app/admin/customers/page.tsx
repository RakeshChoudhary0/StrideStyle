"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { adminApi } from "@/lib/api";
import { formatDateShort, formatINR } from "@/lib/format";
import type { CustomerSummary } from "@/types";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { Card } from "@/components/ui/Card";
import { Input, Select } from "@/components/ui/Input";
import { TableSkeleton } from "@/components/ui/Skeleton";

export default function AdminCustomersPage() {
  const router = useRouter();
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [verified, setVerified] = useState("all");
  const [spendRange, setSpendRange] = useState("all");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCustomers(await adminApi.getCustomers({ search, verified, spendRange }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load customers.");
    } finally {
      setLoading(false);
    }
  }, [search, verified, spendRange]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 250);
    return () => clearTimeout(timer);
  }, [load]);

  const columns: Array<Column<CustomerSummary>> = [
    {
      key: "customer",
      header: "Customer",
      render: (row) => (
        <div>
          <p className="text-xs font-semibold text-zinc-950">{row.name || "Unnamed"}</p>
          <p className="text-[11px] text-zinc-400">{row.email}</p>
        </div>
      ),
    },
    { key: "phone", header: "Phone", render: (row) => <span className="text-xs text-zinc-600">{row.phone || "—"}</span> },
    { key: "city", header: "City", render: (row) => <span className="text-xs text-zinc-600">{row.city}</span> },
    { key: "orders", header: "Orders", render: (row) => <span className="text-xs font-semibold tabular-nums">{row.totalOrders}</span> },
    { key: "spent", header: "Total Spent", render: (row) => <span className="text-xs font-bold tabular-nums text-zinc-950">{formatINR(row.totalSpent)}</span> },
    { key: "last", header: "Last Order", render: (row) => <span className="whitespace-nowrap text-xs text-zinc-500">{formatDateShort(row.lastOrderDate)}</span> },
    { key: "joined", header: "Joined", render: (row) => <span className="whitespace-nowrap text-xs text-zinc-500">{formatDateShort(row.createdAt)}</span> },
  ];

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">CRM</p>
        <h1 className="mt-1 text-2xl font-black tracking-tight text-zinc-950">Customers</h1>
        <p className="mt-1 text-xs text-zinc-500">Registered storefront customers and their spend history.</p>
      </div>

      <Card className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
        <Input placeholder="Search name, email, phone or city..." value={search} onChange={(event) => setSearch(event.target.value)} />
        <Select
          aria-label="Verification"
          value={verified}
          onChange={(event) => setVerified(event.target.value)}
          options={[
            { value: "all", label: "All Customers" },
            { value: "verified", label: "Verified" },
            { value: "unverified", label: "Unverified" },
          ]}
        />
        <Select
          aria-label="Spend range"
          value={spendRange}
          onChange={(event) => setSpendRange(event.target.value)}
          options={[
            { value: "all", label: "All Spend" },
            { value: "under_5k", label: "Under ₹5,000" },
            { value: "5k_15k", label: "₹5,000 – ₹15,000" },
            { value: "above_15k", label: "Above ₹15,000" },
          ]}
        />
      </Card>

      {error && <p className="border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</p>}
      {loading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : (
        <DataTable columns={columns} rows={customers} rowKey={(row) => row.id} onRowClick={(row) => router.push(`/admin/customers/${row.id}`)} emptyMessage="No customers yet." />
      )}
    </div>
  );
}
