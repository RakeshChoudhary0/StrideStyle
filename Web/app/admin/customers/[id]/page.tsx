"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { adminApi } from "@/lib/api";
import { formatDateShort, formatINR } from "@/lib/format";
import type { CustomerDetailData } from "@/types";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { StatsCard } from "@/components/admin/StatsCards";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import type { OrderSummary } from "@/types";

function AdminCustomerDetailPageInner() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const [data, setData] = useState<CustomerDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await adminApi.getCustomer(id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load customer.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-48" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return <div className="border border-red-200 bg-red-50 p-6 text-sm text-red-700">{error ?? "Customer not found."}</div>;
  }

  const orderColumns: Array<Column<OrderSummary>> = [
    { key: "order", header: "Order", render: (row) => <span className="font-mono text-xs font-semibold">#{row.orderNumber}</span> },
    { key: "items", header: "Items", render: (row) => <span className="text-xs">{row.itemsCount}</span> },
    { key: "amount", header: "Amount", render: (row) => <span className="text-xs font-bold">{formatINR(row.totalAmount)}</span> },
    { key: "payment", header: "Payment", render: (row) => <StatusBadge status={row.paymentStatus} /> },
    { key: "status", header: "Status", render: (row) => <StatusBadge status={row.orderStatus} /> },
    { key: "date", header: "Date", render: (row) => <span className="text-xs text-zinc-500">{formatDateShort(row.createdAt)}</span> },
  ];

  return (
    <div className="space-y-5">
      <div>
        <button type="button" onClick={() => router.push("/admin/customers")} className="mb-2 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-950">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to customers
        </button>
        <h1 className="text-2xl font-black tracking-tight text-zinc-950">{data.customer.name || "Customer"}</h1>
        <p className="mt-1 text-xs text-zinc-500">{data.customer.email} · {data.customer.phone || "No phone"} · Joined {formatDateShort(data.customer.createdAt)}</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatsCard title="Total Orders" value={String(data.stats.totalOrders)} />
        <StatsCard title="Lifetime Value" value={formatINR(data.stats.lifetimeValue)} />
        <StatsCard title="Average Order Value" value={formatINR(data.stats.avgOrderValue)} />
      </div>

      <Card>
        <CardHeader><CardTitle>Orders</CardTitle></CardHeader>
        <div className="divide-y divide-zinc-100">
          {data.orders.length === 0 ? (
            <p className="p-5 text-xs text-zinc-400">No orders yet.</p>
          ) : (
            <DataTable columns={orderColumns} rows={data.orders} rowKey={(row) => row.id} onRowClick={(row) => router.push(`/admin/orders/${row.id}`)} />
          )}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Addresses ({data.addresses.length})</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {data.addresses.length === 0 && <p className="text-xs text-zinc-400">No saved addresses.</p>}
            {data.addresses.map((address) => (
              <div key={address.id} className="border border-zinc-200 bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-600">
                <p className="font-semibold text-zinc-950">{address.fullName} {address.isDefault && <span className="ml-1 bg-zinc-950 px-1.5 py-0.5 text-[9px] text-white">Default</span>}</p>
                <p>{address.addressLine1}{address.addressLine2 ? `, ${address.addressLine2}` : ""}</p>
                <p>{address.city}, {address.state} — {address.pincode}, {address.country}</p>
                <p>{address.phone}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Favorites ({data.favorites.length})</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {data.favorites.length === 0 && <p className="text-xs text-zinc-400">No favorites yet.</p>}
            {data.favorites.map((entry) => (
              <Link key={entry.favorite.id} href={`/admin/products/${entry.parent._id}/edit`} className="flex items-center gap-3 border border-zinc-200 p-3 hover:border-zinc-400">
                <div className="h-12 w-10 shrink-0 overflow-hidden border border-zinc-200 bg-zinc-100">
                  {entry.variant.images[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={entry.variant.images[0]} alt={entry.parent.name} className="h-full w-full object-cover" />
                  ) : null}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-zinc-950">{entry.parent.name}</p>
                  <p className="text-[11px] text-zinc-500">{entry.variant.colorName} · {formatINR(entry.variant.salePrice)}</p>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function AdminCustomerDetailPage() {
  return (
    <Suspense fallback={<div className="space-y-4"><div className="h-10 w-48 animate-pulse bg-zinc-100" /><div className="h-64 w-full animate-pulse bg-zinc-100" /></div>}>
      <AdminCustomerDetailPageInner />
    </Suspense>
  );
}
