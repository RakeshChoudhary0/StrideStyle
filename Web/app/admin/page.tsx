"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, IndianRupee, PackagePlus, ShoppingBag, Users } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { adminApi } from "@/lib/api";
import { formatDateShort, formatINR, formatNumberIN } from "@/lib/format";
import type { DashboardData, DateRangePreset } from "@/types";
import { StatsCard } from "@/components/admin/StatsCards";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/Badge";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { Button } from "@/components/ui/Button";

const RANGES: Array<{ value: DateRangePreset; label: string }> = [
  { value: "today", label: "Today" },
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "12m", label: "12 months" },
];

export default function AdminDashboardPage() {
  const router = useRouter();
  const [range, setRange] = useState<DateRangePreset>("30d");
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [metric, setMetric] = useState<"revenue" | "orders">("revenue");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await adminApi.getDashboard(range));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load dashboard.");
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">Overview</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-zinc-950">Dashboard</h1>
          <p className="mt-1 text-xs text-zinc-500">Store performance, fulfillment queue and inventory health.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex border border-zinc-200 bg-white p-0.5">
            {RANGES.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setRange(option.value)}
                className={`cursor-pointer px-3 py-1.5 text-xs font-semibold transition-colors ${
                  range === option.value ? "bg-zinc-950 text-white" : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
          <Button size="sm" onClick={() => router.push("/admin/products/new")}>
            <PackagePlus className="h-4 w-4" /> Add Product
          </Button>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={6} cols={4} />
      ) : error || !data ? (
        <Card className="p-8 text-center">
          <p className="text-sm font-medium text-zinc-800">{error ?? "Could not load dashboard metrics."}</p>
          <Button size="sm" className="mt-3" onClick={() => void load()}>Retry</Button>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatsCard title="Total Revenue" value={formatINR(data.kpis.revenue.value)} change={data.kpis.revenue.change} icon={<IndianRupee className="h-4 w-4" />} sparkline={data.kpis.revenue.sparkline} />
            <StatsCard title="Total Orders" value={formatNumberIN(data.kpis.orders.value)} change={data.kpis.orders.change} icon={<ShoppingBag className="h-4 w-4" />} sparkline={data.kpis.orders.sparkline} />
            <StatsCard title="New Customers" value={formatNumberIN(data.kpis.newCustomers.value)} change={data.kpis.newCustomers.change} icon={<Users className="h-4 w-4" />} sparkline={data.kpis.newCustomers.sparkline} />
            <StatsCard title="Low Stock Items" value={formatNumberIN(data.kpis.lowStock.value)} change={data.kpis.lowStock.change} inverseTrendColor icon={<AlertTriangle className="h-4 w-4 text-amber-500" />} sparkline={data.kpis.lowStock.sparkline} />
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <div>
                  <CardTitle>Sales Overview</CardTitle>
                  <CardDescription>{metric === "revenue" ? "Gross merchandise value (₹)" : "Confirmed order volume"}</CardDescription>
                </div>
                <div className="inline-flex border border-zinc-200 bg-zinc-100 p-0.5">
                  {(["revenue", "orders"] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setMetric(option)}
                      className={`cursor-pointer px-2.5 py-1 text-xs font-medium capitalize ${
                        metric === option ? "bg-white text-zinc-950 shadow-sm" : "text-zinc-500"
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </CardHeader>
              <CardContent className="h-[290px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.salesOverview} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#4F46E5" stopOpacity={0.28} />
                        <stop offset="100%" stopColor="#4F46E5" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#a1a1aa" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "#a1a1aa" }} axisLine={false} tickLine={false} width={52} tickFormatter={(value: number) => (metric === "revenue" ? `₹${value >= 1000 ? `${Math.round(value / 1000)}k` : value}` : String(value))} />
                    <Tooltip formatter={(value: unknown) => [metric === "revenue" ? formatINR(Number(value)) : `${value} orders`, metric === "revenue" ? "Revenue" : "Orders"]} />
                    <Area type="monotone" dataKey={metric} stroke="#4F46E5" strokeWidth={2} fill="url(#salesGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Orders by Status</CardTitle>
                  <CardDescription>Fulfillment stages</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="flex h-[290px] flex-col justify-between">
                <div className="h-[180px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={data.ordersByStatus.filter((entry) => entry.count > 0)} dataKey="count" nameKey="label" innerRadius={52} outerRadius={76} paddingAngle={3}>
                        {data.ordersByStatus.filter((entry) => entry.count > 0).map((entry) => (
                          <Cell key={entry.status} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                  {data.ordersByStatus.map((entry) => (
                    <div key={entry.status} className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-zinc-500">
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: entry.color }} />
                        {entry.label}
                      </span>
                      <span className="font-semibold tabular-nums text-zinc-950">{entry.count}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Low Stock Alerts</CardTitle>
                  <CardDescription>SKUs at or below threshold</CardDescription>
                </div>
                <Link href="/admin/inventory?filter=low" className="text-xs font-medium text-accent hover:underline">View all</Link>
              </CardHeader>
              <div className="divide-y divide-zinc-100">
                {data.lowStockAlerts.length === 0 ? (
                  <p className="p-5 text-xs text-zinc-400">All SKUs are adequately stocked.</p>
                ) : (
                  data.lowStockAlerts.map((item) => (
                    <div key={`${item.variantId}-${item.size}`} className="flex items-center justify-between gap-3 px-5 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-zinc-950">{item.productName}</p>
                        <p className="truncate text-[11px] text-zinc-500">{item.colorName} · Size {item.size}</p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${item.stock === 0 ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}>
                        {item.stock === 0 ? "Out" : `${item.stock} left`}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Top Selling Products</CardTitle>
                  <CardDescription>Ranked by revenue</CardDescription>
                </div>
                <Link href="/admin/products" className="text-xs font-medium text-accent hover:underline">Catalog</Link>
              </CardHeader>
              <div className="divide-y divide-zinc-100">
                {data.topSellingProducts.length === 0 ? (
                  <p className="p-5 text-xs text-zinc-400">No sales in this period.</p>
                ) : (
                  data.topSellingProducts.map((product) => (
                    <Link key={product.parentId} href={`/admin/products/${product.parentId}/edit`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-zinc-50">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-zinc-950">{product.name}</p>
                        <p className="text-[11px] tabular-nums text-zinc-500">{product.unitsSold} units sold</p>
                      </div>
                      <span className="shrink-0 text-xs font-semibold tabular-nums text-zinc-950">{formatINR(product.revenue)}</span>
                    </Link>
                  ))
                )}
              </div>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Revenue by Category</CardTitle>
                  <CardDescription>Top apparel lines</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.revenueByCategory} layout="vertical" margin={{ top: 4, right: 12, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: "#a1a1aa" }} axisLine={false} tickLine={false} tickFormatter={(value: number) => `₹${Math.round(value / 1000)}k`} />
                    <YAxis type="category" dataKey="category" width={100} tick={{ fontSize: 11, fill: "#52525b" }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(value: unknown) => [formatINR(Number(value)), "Revenue"]} />
                    <Bar dataKey="revenue" fill="#4F46E5" radius={[0, 6, 6, 0]} barSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Recent Orders</CardTitle>
                <CardDescription>Latest customer orders</CardDescription>
              </div>
              <Link href="/admin/orders" className="text-xs font-medium text-accent hover:underline">All Orders</Link>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50/70 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentOrders.map((order) => (
                    <tr key={order.id} onClick={() => router.push(`/admin/orders/${order.id}`)} className="cursor-pointer border-b border-zinc-100 hover:bg-zinc-50">
                      <td className="px-4 py-3 font-mono text-xs font-semibold">#{order.orderNumber}</td>
                      <td className="px-4 py-3 text-xs font-medium text-zinc-950">
                        {order.customerName}
                        <span className="ml-1 text-[11px] text-zinc-400">· {order.itemsCount} item{order.itemsCount === 1 ? "" : "s"}</span>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold tabular-nums">{formatINR(order.totalAmount)}</td>
                      <td className="px-4 py-3"><StatusBadge status={order.paymentStatus} /></td>
                      <td className="px-4 py-3"><StatusBadge status={order.orderStatus} /></td>
                      <td className="px-4 py-3 text-xs text-zinc-500">{formatDateShort(order.createdAt)}</td>
                    </tr>
                  ))}
                  {data.recentOrders.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-xs text-zinc-400">No orders yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
