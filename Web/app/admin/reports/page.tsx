"use client";

import { useCallback, useEffect, useState } from "react";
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
import { formatINR, formatNumberIN } from "@/lib/format";
import type { DateRangePreset, ReportsData } from "@/types";
import { StatsCard } from "@/components/admin/StatsCards";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { Button } from "@/components/ui/Button";

const RANGES: Array<{ value: DateRangePreset; label: string }> = [
  { value: "today", label: "Today" },
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "12m", label: "12 months" },
];

function pct(current: number, previous: number): string {
  if (previous <= 0) return current > 0 ? "+100%" : "0%";
  const value = ((current - previous) / previous) * 100;
  return `${value >= 0 ? "+" : ""}${value.toFixed(1)}%`;
}

export default function AdminReportsPage() {
  const [range, setRange] = useState<DateRangePreset>("30d");
  const [compare, setCompare] = useState(true);
  const [data, setData] = useState<ReportsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await adminApi.getReports(range, compare));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load reports.");
    } finally {
      setLoading(false);
    }
  }, [range, compare]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-end">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">Analytics</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-zinc-950">Reports</h1>
          <p className="mt-1 text-xs text-zinc-500">Revenue, orders, customers and product performance.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex border border-zinc-200 bg-white p-0.5">
            {RANGES.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setRange(option.value)}
                className={`cursor-pointer px-3 py-1.5 text-xs font-semibold ${range === option.value ? "bg-zinc-950 text-white" : "text-zinc-600 hover:text-zinc-950"}`}
              >
                {option.label}
              </button>
            ))}
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700">
            <input type="checkbox" checked={compare} onChange={(event) => setCompare(event.target.checked)} className="accent-zinc-950" />
            Compare previous period
          </label>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={6} cols={4} />
      ) : error || !data ? (
        <Card className="p-8 text-center">
          <p className="text-sm text-zinc-800">{error ?? "Could not load reports."}</p>
          <Button size="sm" className="mt-3" onClick={() => void load()}>Retry</Button>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatsCard title="Revenue" value={formatINR(data.kpis.revenue)} change={data.kpis.prevRevenue ? Number((((data.kpis.revenue - data.kpis.prevRevenue) / data.kpis.prevRevenue) * 100).toFixed(1)) : 0} />
            <StatsCard title="Orders" value={formatNumberIN(data.kpis.orders)} change={data.kpis.prevOrders ? Number((((data.kpis.orders - data.kpis.prevOrders) / data.kpis.prevOrders) * 100).toFixed(1)) : 0} />
            <StatsCard title="Avg Order Value" value={formatINR(data.kpis.aov)} change={data.kpis.prevAov ? Number((((data.kpis.aov - data.kpis.prevAov) / data.kpis.prevAov) * 100).toFixed(1)) : 0} />
            <StatsCard title="New Customers" value={formatNumberIN(data.kpis.newCustomers)} change={data.kpis.prevNewCustomers ? Number((((data.kpis.newCustomers - data.kpis.prevNewCustomers) / data.kpis.prevNewCustomers) * 100).toFixed(1)) : 0} />
          </div>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Revenue Trend</CardTitle>
                <CardDescription>Current period vs previous period</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.timeSeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="reportGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#4F46E5" stopOpacity={0.25} />
                      <stop offset="100%" stopColor="#4F46E5" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#a1a1aa" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#a1a1aa" }} axisLine={false} tickLine={false} width={56} tickFormatter={(value: number) => `₹${value >= 1000 ? `${Math.round(value / 1000)}k` : value}`} />
                  <Tooltip formatter={(value: unknown, name: unknown) => [formatINR(Number(value)), name === "prevRevenue" ? "Previous" : "Current"]} />
                  <Area type="monotone" dataKey="revenue" stroke="#4F46E5" strokeWidth={2} fill="url(#reportGrad)" />
                  {compare && <Area type="monotone" dataKey="prevRevenue" stroke="#a1a1aa" strokeWidth={1.5} strokeDasharray="4 4" fill="none" />}
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <div>
                  <CardTitle>Sales by Category</CardTitle>
                  <CardDescription>Revenue and units by department</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.salesByCategory} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#52525b" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "#a1a1aa" }} axisLine={false} tickLine={false} width={56} tickFormatter={(value: number) => `₹${Math.round(value / 1000)}k`} />
                    <Tooltip formatter={(value: unknown) => [formatINR(Number(value)), "Revenue"]} />
                    <Bar dataKey="revenue" fill="#4F46E5" radius={[6, 6, 0, 0]} barSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Order Status</CardTitle>
                  <CardDescription>Distribution in period</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={data.orderStatusDistribution.filter((entry) => entry.count > 0)} dataKey="count" nameKey="status" innerRadius={58} outerRadius={88} paddingAngle={3}>
                      {data.orderStatusDistribution.filter((entry) => entry.count > 0).map((entry) => (
                        <Cell key={entry.status} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Payment Methods</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {data.salesByPaymentMethod.map((method) => {
                  const total = data.salesByPaymentMethod.reduce((sum, entry) => sum + entry.amount, 0) || 1;
                  const width = Math.round((method.amount / total) * 100);
                  return (
                    <div key={method.method} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-zinc-800">{method.method} <span className="font-normal text-zinc-400">({method.count} orders)</span></span>
                        <span className="font-bold tabular-nums text-zinc-950">{formatINR(method.amount)}</span>
                      </div>
                      <div className="h-2 w-full bg-zinc-100">
                        <div className="h-full bg-accent" style={{ width: `${width}%` }} />
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Top Products</CardTitle></CardHeader>
              <div className="divide-y divide-zinc-100">
                {data.topProducts.map((product, index) => (
                  <div key={product.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="text-xs font-black tabular-nums text-zinc-300">#{index + 1}</span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-zinc-950">{product.name}</p>
                        <p className="text-[11px] capitalize text-zinc-400">{product.category} · {product.units} units</p>
                      </div>
                    </div>
                    <span className="text-xs font-bold tabular-nums text-zinc-950">{formatINR(product.revenue)}</span>
                  </div>
                ))}
                {data.topProducts.length === 0 && <p className="p-5 text-xs text-zinc-400">No product sales in this period.</p>}
              </div>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle>Top Customers</CardTitle></CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50/70 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">City</th>
                    <th className="px-4 py-3">Orders</th>
                    <th className="px-4 py-3">Total Spent</th>
                  </tr>
                </thead>
                <tbody>
                  {data.topCustomers.map((customer) => (
                    <tr key={customer.id} className="border-b border-zinc-100 last:border-b-0">
                      <td className="px-4 py-3 text-xs font-semibold text-zinc-950">{customer.name}</td>
                      <td className="px-4 py-3 text-xs text-zinc-500">{customer.city}</td>
                      <td className="px-4 py-3 text-xs tabular-nums">{customer.orders}</td>
                      <td className="px-4 py-3 text-xs font-bold tabular-nums">{formatINR(customer.totalSpent)}</td>
                    </tr>
                  ))}
                  {data.topCustomers.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-xs text-zinc-400">No customer orders in this period.</td>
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
