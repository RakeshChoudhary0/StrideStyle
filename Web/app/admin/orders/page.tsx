"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { adminApi } from "@/lib/api";
import { formatDateShort, formatINR } from "@/lib/format";
import type { OrderStatus, OrderSummary } from "@/types";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { Input, Select } from "@/components/ui/Input";
import { StatusBadge } from "@/components/ui/Badge";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { Card } from "@/components/ui/Card";

const STATUS_TABS: Array<{ value: OrderStatus | "all"; label: string }> = [
  { value: "all", label: "All" },
  { value: "placed", label: "Placed" },
  { value: "packed", label: "Packed" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
  { value: "returned", label: "Returned" },
];

export default function AdminOrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [orderStatus, setOrderStatus] = useState<OrderStatus | "all">("all");
  const [paymentStatus, setPaymentStatus] = useState("all");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminApi.getOrders({ search, orderStatus, paymentStatus });
      setOrders(data.orders);
      setCounts(data.counts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load orders.");
    } finally {
      setLoading(false);
    }
  }, [search, orderStatus, paymentStatus]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 250);
    return () => clearTimeout(timer);
  }, [load]);

  const columns: Array<Column<OrderSummary>> = [
    { key: "order", header: "Order", render: (row) => <span className="font-mono text-xs font-semibold text-zinc-950">#{row.orderNumber}</span> },
    {
      key: "customer",
      header: "Customer",
      render: (row) => (
        <div>
          <p className="text-xs font-medium text-zinc-950">{row.customerName}</p>
          <p className="text-[11px] text-zinc-400">{row.customerPhone || row.customerEmail || "—"}</p>
        </div>
      ),
    },
    { key: "items", header: "Items", render: (row) => <span className="text-xs tabular-nums text-zinc-600">{row.itemsCount}</span> },
    { key: "amount", header: "Amount", render: (row) => <span className="text-xs font-bold tabular-nums text-zinc-950">{formatINR(row.totalAmount)}</span> },
    {
      key: "payment",
      header: "Payment",
      render: (row) => (
        <div className="flex flex-col items-start gap-1">
          <StatusBadge status={row.paymentStatus} />
          <span className="text-[11px] uppercase tracking-wider text-zinc-400">{row.paymentMethod}</span>
        </div>
      ),
    },
    { key: "status", header: "Status", render: (row) => <StatusBadge status={row.orderStatus} /> },
    { key: "date", header: "Date", render: (row) => <span className="whitespace-nowrap text-xs text-zinc-500">{formatDateShort(row.createdAt)}</span> },
  ];

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">Fulfillment</p>
        <h1 className="mt-1 text-2xl font-black tracking-tight text-zinc-950">Orders</h1>
        <p className="mt-1 text-xs text-zinc-500">Track payments, pack orders and update delivery status.</p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setOrderStatus(tab.value)}
            className={`cursor-pointer border px-3 py-1.5 text-xs font-semibold transition-colors ${
              orderStatus === tab.value ? "border-zinc-950 bg-zinc-950 text-white" : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400"
            }`}
          >
            {tab.label}
            <span className="ml-1.5 opacity-70">{counts[tab.value] ?? 0}</span>
          </button>
        ))}
      </div>

      <Card className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
        <Input placeholder="Search order, customer or phone..." value={search} onChange={(event) => setSearch(event.target.value)} />
        <Select
          aria-label="Payment status"
          value={paymentStatus}
          onChange={(event) => setPaymentStatus(event.target.value)}
          options={[
            { value: "all", label: "All Payment Status" },
            { value: "pending", label: "Pending" },
            { value: "paid", label: "Paid" },
            { value: "failed", label: "Failed" },
            { value: "refunded", label: "Refunded" },
          ]}
        />
      </Card>

      {error && <p className="border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</p>}
      {loading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : (
        <DataTable columns={columns} rows={orders} rowKey={(row) => row.id} onRowClick={(row) => router.push(`/admin/orders/${row.id}`)} emptyMessage="No orders found." />
      )}
    </div>
  );
}
