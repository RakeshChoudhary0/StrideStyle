import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  IndianRupee,
  PackagePlus,
  ShoppingBag,
  Users,
} from "lucide-react";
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
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getDashboardStats } from "@/services/api";
import { useAppStore } from "@/store/useAppStore";
import { formatDateShort, formatINR, formatNumberIN } from "@/lib/utils";
import type { DateRangePreset } from "@/types";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { DateRangePresetPicker } from "@/components/ui/DateRangePicker";
import { KpiCard } from "@/components/ui/KpiCard";
import { PageHeader } from "@/components/ui/PageHeader";
import { SafeImage } from "@/components/ui/SafeImage";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/Badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/Table";

function getGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return "Good morning";
  if (hr < 17) return "Good afternoon";
  return "Good evening";
}

export const DashboardPage: React.FC = () => {
  const [range, setRange] = React.useState<DateRangePreset>("30d");
  const [chartMetric, setChartMetric] = React.useState<"revenue" | "orders">("revenue");
  const { auth } = useAppStore();
  const navigate = useNavigate();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["dashboard", range],
    queryFn: () => getDashboardStats(range),
  });

  const adminFirstName = (auth.admin?.name ?? "Admin").split(" ")[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${getGreeting()}, ${adminFirstName}`}
        description="Store performance, fulfillment queue, and inventory health across StrideStyle India."
        actions={
          <>
            <DateRangePresetPicker value={range} onChange={setRange} />
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/orders?status=placed")}
            >
              Pending Orders ({data?.pendingOrdersCount ?? 0})
            </Button>
            <Button size="sm" onClick={() => navigate("/products/new")}>
              <PackagePlus className="h-4 w-4" />
              Add Product
            </Button>
          </>
        }
      />

      {isLoading ? (
        <DashboardSkeleton />
      ) : isError || !data ? (
        <Card className="p-8 text-center">
          <p className="text-sm font-medium text-[var(--text-primary)]">
            Could not load dashboard metrics.
          </p>
          <Button size="sm" className="mt-3" onClick={() => refetch()}>
            Retry
          </Button>
        </Card>
      ) : (
        <>
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiCard
              title="Total Revenue"
              value={formatINR(data.kpis.revenue.value)}
              change={data.kpis.revenue.change}
              icon={<IndianRupee className="h-4 w-4" />}
              sparkline={data.kpis.revenue.sparkline}
              onClick={() => navigate("/reports")}
            />
            <KpiCard
              title="Total Orders"
              value={formatNumberIN(data.kpis.orders.value)}
              change={data.kpis.orders.change}
              icon={<ShoppingBag className="h-4 w-4" />}
              sparkline={data.kpis.orders.sparkline}
              onClick={() => navigate("/orders")}
            />
            <KpiCard
              title="New Customers"
              value={formatNumberIN(data.kpis.newCustomers.value)}
              change={data.kpis.newCustomers.change}
              icon={<Users className="h-4 w-4" />}
              sparkline={data.kpis.newCustomers.sparkline}
              onClick={() => navigate("/customers")}
            />
            <KpiCard
              title="Low Stock Items"
              value={formatNumberIN(data.kpis.lowStock.value)}
              change={data.kpis.lowStock.change}
              inverseTrendColor
              icon={<AlertTriangle className="h-4 w-4 text-amber-500" />}
              sparkline={data.kpis.lowStock.sparkline}
              onClick={() => navigate("/inventory?filter=low")}
            />
          </div>

          {/* Primary Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Sales Overview */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <div>
                  <CardTitle>Sales Overview</CardTitle>
                  <CardDescription>
                    {chartMetric === "revenue"
                      ? "Gross merchandise value (₹) over selected window"
                      : "Confirmed orders volume over selected window"}
                  </CardDescription>
                </div>
                <div className="inline-flex rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-0.5">
                  <button
                    type="button"
                    onClick={() => setChartMetric("revenue")}
                    className={`rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                      chartMetric === "revenue"
                        ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                        : "text-[var(--text-secondary)]"
                    }`}
                  >
                    Revenue
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMetric("orders")}
                    className={`rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                      chartMetric === "orders"
                        ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                        : "text-[var(--text-secondary)]"
                    }`}
                  >
                    Orders
                  </button>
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
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v: number) =>
                        chartMetric === "revenue"
                          ? `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`
                          : String(v)
                      }
                      width={52}
                    />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-subtle)",
                        borderRadius: "8px",
                        fontSize: "12px",
                        color: "var(--text-primary)",
                      }}
                      formatter={(val: unknown) => [
                        chartMetric === "revenue"
                          ? formatINR(Number(val))
                          : `${val} orders`,
                        chartMetric === "revenue" ? "Revenue" : "Orders",
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey={chartMetric}
                      stroke="#4F46E5"
                      strokeWidth={2}
                      fill="url(#salesGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Orders by Status Donut */}
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Orders by Status</CardTitle>
                  <CardDescription>Distribution across fulfillment stages</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col justify-between h-[290px]">
                <div className="h-[180px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.ordersByStatus.filter((s) => s.count > 0)}
                        dataKey="count"
                        nameKey="label"
                        innerRadius={52}
                        outerRadius={76}
                        paddingAngle={3}
                      >
                        {data.ordersByStatus
                          .filter((s) => s.count > 0)
                          .map((entry) => (
                            <Cell key={entry.status} fill={entry.color} />
                          ))}
                      </Pie>
                      <RechartsTooltip
                        contentStyle={{
                          backgroundColor: "var(--bg-surface)",
                          borderColor: "var(--border-subtle)",
                          borderRadius: "8px",
                          fontSize: "12px",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                  {data.ordersByStatus.map((s) => (
                    <div key={s.status} className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: s.color }}
                        />
                        {s.label}
                      </span>
                      <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                        {s.count}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Secondary Grid: Low Stock Alerts, Top Products, Revenue by Category */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Low Stock Alerts */}
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Low Stock Alerts</CardTitle>
                  <CardDescription>SKUs at or below reorder threshold</CardDescription>
                </div>
                <Link
                  to="/inventory?filter=low"
                  className="text-xs font-medium text-[#4F46E5] hover:underline"
                >
                  View all
                </Link>
              </CardHeader>
              <CardContent className="p-0 divide-y divide-[var(--border-subtle)]">
                {data.lowStockAlerts.length === 0 ? (
                  <p className="p-5 text-xs text-[var(--text-muted)]">
                    All SKUs are adequately stocked.
                  </p>
                ) : (
                  data.lowStockAlerts.map((item) => (
                    <div
                      key={`${item.variantId}-${item.size}`}
                      className="flex items-center justify-between gap-3 px-5 py-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <SafeImage
                          src={item.image}
                          alt={item.productName}
                          className="h-10 w-10 rounded-[8px] shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                            {item.productName}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)] truncate">
                            {item.colorName} · Size {item.size}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                            item.stock === 0
                              ? "bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300"
                              : "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                          }`}
                        >
                          {item.stock === 0 ? "Out" : `${item.stock} left`}
                        </span>
                        <Link
                          to="/inventory"
                          className="text-xs font-medium text-[#4F46E5] hover:underline"
                        >
                          Restock
                        </Link>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            {/* Top Selling Products */}
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Top Selling Products</CardTitle>
                  <CardDescription>Ranked by revenue in period</CardDescription>
                </div>
                <Link
                  to="/products"
                  className="text-xs font-medium text-[#4F46E5] hover:underline"
                >
                  Catalog
                </Link>
              </CardHeader>
              <CardContent className="p-0 divide-y divide-[var(--border-subtle)]">
                {data.topSellingProducts.map((prod) => (
                  <Link
                    key={prod.parentId}
                    to={`/products/${prod.parentId}/edit`}
                    className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-[var(--bg-muted)]/55 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <SafeImage
                        src={prod.image}
                        alt={prod.name}
                        className="h-10 w-10 rounded-[8px] shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                          {prod.name}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                          {prod.unitsSold} units sold
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold tabular-nums text-[var(--text-primary)] shrink-0">
                      {formatINR(prod.revenue)}
                    </span>
                  </Link>
                ))}
              </CardContent>
            </Card>

            {/* Revenue by Category Bar Chart */}
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Revenue by Category</CardTitle>
                  <CardDescription>Top performing apparel lines</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.revenueByCategory}
                    layout="vertical"
                    margin={{ top: 4, right: 12, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`}
                    />
                    <YAxis
                      type="category"
                      dataKey="category"
                      width={110}
                      tick={{ fontSize: 11, fill: "var(--text-secondary)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-subtle)",
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                      formatter={(val: unknown) => [formatINR(Number(val)), "Revenue"]}
                    />
                    <Bar dataKey="revenue" fill="#4F46E5" radius={[0, 6, 6, 0]} barSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Recent Orders Table */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Recent Orders</CardTitle>
                <CardDescription>Latest customer orders across India</CardDescription>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/orders")}
              >
                All Orders
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </CardHeader>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Order ID</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.recentOrders.map((order) => (
                  <TableRow
                    key={order.id}
                    className="cursor-pointer"
                    onClick={() => navigate(`/orders/${order.id}`)}
                  >
                    <TableCell className="font-mono text-xs font-semibold">
                      #{order.id}
                    </TableCell>
                    <TableCell>
                      <div className="text-xs font-medium text-[var(--text-primary)]">
                        {order.customerName}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {order.itemsCount} item{order.itemsCount > 1 ? "s" : ""}
                      </div>
                    </TableCell>
                    <TableCell className="font-semibold tabular-nums text-xs">
                      {formatINR(order.totalAmount)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={order.paymentStatus} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={order.orderStatus} />
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-secondary)] tabular-nums">
                      {formatDateShort(order.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/orders/${order.id}`);
                        }}
                      >
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </>
      )}
    </div>
  );
};
