import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Printer } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { getReports } from "@/services/api";
import { exportToCsv, formatINR, formatNumberIN } from "@/lib/utils";
import type { DateRangePreset } from "@/types";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { DateRangePresetPicker } from "@/components/ui/DateRangePicker";
import { PageHeader } from "@/components/ui/PageHeader";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { Switch } from "@/components/ui/Switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/Table";

const PAYMENT_COLORS = ["#4F46E5", "#0EA5E9", "#D97706", "#16A34A"];

export const ReportsPage: React.FC = () => {
  const [range, setRange] = React.useState<DateRangePreset>("12m");
  const [comparePrevious, setComparePrevious] = React.useState(true);

  const { data, isLoading } = useQuery({
    queryKey: ["reports", range, comparePrevious],
    queryFn: () => getReports(range, comparePrevious),
  });

  const handleExportCsv = () => {
    if (!data) return;
    exportToCsv(
      `stridestyle-report-${range}.csv`,
      data.timeSeries.map((row) => ({
        Period: row.label,
        RevenueINR: row.revenue,
        PreviousPeriodRevenueINR: row.prevRevenue,
        Orders: row.orders,
        NewCustomers: row.customers,
      }))
    );
    toast.success("Analytics report exported to CSV");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics"
        description="Revenue trends, category mix, payment channels, and top performers."
        actions={
          <>
            <div className="no-print flex items-center gap-2 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs">
              <span className="text-[var(--text-secondary)]">Compare previous</span>
              <Switch
                checked={comparePrevious}
                onCheckedChange={setComparePrevious}
                ariaLabel="Compare to previous period"
              />
            </div>
            <DateRangePresetPicker value={range} onChange={setRange} />
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              disabled={!data}
              className="no-print"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              className="no-print"
            >
              <Printer className="h-4 w-4" />
              Print
            </Button>
          </>
        }
      />

      {isLoading || !data ? (
        <DashboardSkeleton />
      ) : (
        <>
          {/* Summary Metric Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-5">
              <p className="text-xs text-[var(--text-muted)]">Net Revenue</p>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums">
                {formatINR(data.kpis.revenue)}
              </p>
              {comparePrevious && (
                <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
                  Prev. period: {formatINR(data.kpis.prevRevenue)}
                </p>
              )}
            </Card>
            <Card className="p-5">
              <p className="text-xs text-[var(--text-muted)]">Orders</p>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums">
                {formatNumberIN(data.kpis.orders)}
              </p>
              {comparePrevious && (
                <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
                  Prev. period: {formatNumberIN(data.kpis.prevOrders)}
                </p>
              )}
            </Card>
            <Card className="p-5">
              <p className="text-xs text-[var(--text-muted)]">Average Order Value</p>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums">
                {formatINR(data.kpis.aov)}
              </p>
              {comparePrevious && (
                <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
                  Prev. period: {formatINR(data.kpis.prevAov)}
                </p>
              )}
            </Card>
            <Card className="p-5">
              <p className="text-xs text-[var(--text-muted)]">New Customers</p>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums">
                {formatNumberIN(data.kpis.newCustomers)}
              </p>
              {comparePrevious && (
                <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
                  Prev. period: {formatNumberIN(data.kpis.prevNewCustomers)}
                </p>
              )}
            </Card>
          </div>

          {/* Charts 1 & 2: Revenue Over Time + Orders Over Time */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Revenue Over Time</CardTitle>
                  <CardDescription>
                    Gross sales (₹){comparePrevious ? " vs previous period dashed" : ""}
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.timeSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`} width={50} />
                    <RechartsTooltip
                      contentStyle={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)", borderRadius: "8px", fontSize: "12px" }}
                      formatter={(val: unknown) => formatINR(Number(val))}
                    />
                    <Area type="monotone" dataKey="revenue" name="Current" stroke="#4F46E5" strokeWidth={2} fill="#4F46E5" fillOpacity={0.14} />
                    {comparePrevious && (
                      <Area type="monotone" dataKey="prevRevenue" name="Previous" stroke="#94A3B8" strokeDasharray="4 4" strokeWidth={1.5} fill="transparent" />
                    )}
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Orders Over Time</CardTitle>
                  <CardDescription>Confirmed order count by bucket</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.timeSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} width={36} />
                    <RechartsTooltip contentStyle={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)", borderRadius: "8px", fontSize: "12px" }} />
                    <Line type="monotone" dataKey="orders" name="Orders" stroke="#0EA5E9" strokeWidth={2} dot={{ r: 3 }} />
                    {comparePrevious && (
                      <Line type="monotone" dataKey="prevOrders" name="Prev Orders" stroke="#94A3B8" strokeDasharray="4 4" strokeWidth={1.5} dot={false} />
                    )}
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Charts 3, 4, 5, 6 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Sales by Category */}
            <Card>
              <CardHeader>
                <CardTitle>Sales by Category</CardTitle>
              </CardHeader>
              <CardContent className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.salesByCategory} layout="vertical" margin={{ left: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`} />
                    <YAxis type="category" dataKey="name" width={125} tick={{ fontSize: 11, fill: "var(--text-secondary)" }} axisLine={false} tickLine={false} />
                    <RechartsTooltip contentStyle={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)", borderRadius: "8px", fontSize: "12px" }} formatter={(v: unknown) => formatINR(Number(v))} />
                    <Bar dataKey="revenue" fill="#4F46E5" radius={[0, 6, 6, 0]} barSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Sales by Payment Method */}
            <Card>
              <CardHeader>
                <CardTitle>Sales by Payment Method</CardTitle>
              </CardHeader>
              <CardContent className="h-[260px] flex items-center gap-4">
                <div className="h-full w-1/2">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={data.salesByPaymentMethod} dataKey="amount" nameKey="method" innerRadius={48} outerRadius={78} paddingAngle={3}>
                        {data.salesByPaymentMethod.map((entry, idx) => (
                          <Cell key={entry.method} fill={PAYMENT_COLORS[idx % PAYMENT_COLORS.length]} />
                        ))}
                      </Pie>
                      <RechartsTooltip contentStyle={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)", borderRadius: "8px", fontSize: "12px" }} formatter={(v: unknown) => formatINR(Number(v))} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex-1 space-y-2.5 text-xs">
                  {data.salesByPaymentMethod.map((pm, idx) => (
                    <div key={pm.method} className="flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: PAYMENT_COLORS[idx % PAYMENT_COLORS.length] }} />
                        <span>{pm.method}</span>
                      </span>
                      <span className="font-semibold tabular-nums">{formatINR(pm.amount)}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* New Customers Over Time */}
            <Card>
              <CardHeader>
                <CardTitle>New Customers Over Time</CardTitle>
              </CardHeader>
              <CardContent className="h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.timeSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} width={30} />
                    <RechartsTooltip contentStyle={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)", borderRadius: "8px", fontSize: "12px" }} />
                    <Bar dataKey="customers" name="New Customers" fill="#16A34A" radius={[4, 4, 0, 0]} barSize={20} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Order Status Distribution */}
            <Card>
              <CardHeader>
                <CardTitle>Order Status Distribution</CardTitle>
              </CardHeader>
              <CardContent className="h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.orderStatusDistribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                    <XAxis dataKey="status" tick={{ fontSize: 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} width={30} />
                    <RechartsTooltip contentStyle={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)", borderRadius: "8px", fontSize: "12px" }} />
                    <Bar dataKey="count" name="Orders" radius={[4, 4, 0, 0]} barSize={28}>
                      {data.orderStatusDistribution.map((entry) => (
                        <Cell key={entry.status} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Top Products & Top Customers Tables */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card className="overflow-hidden">
              <CardHeader>
                <CardTitle>Top Products</CardTitle>
              </CardHeader>
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Product</TableHead>
                    <TableHead className="text-right">Units</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.topProducts.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>
                        <p className="text-xs font-semibold">{p.name}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">{p.category}</p>
                      </TableCell>
                      <TableCell className="text-right text-xs tabular-nums">
                        {p.units}
                      </TableCell>
                      <TableCell className="text-right text-xs font-semibold tabular-nums">
                        {formatINR(p.revenue)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>

            <Card className="overflow-hidden">
              <CardHeader>
                <CardTitle>Top Customers</CardTitle>
              </CardHeader>
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Customer</TableHead>
                    <TableHead className="text-right">Orders</TableHead>
                    <TableHead className="text-right">Total Spent</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.topCustomers.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>
                        <p className="text-xs font-semibold">{c.name}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">{c.city}</p>
                      </TableCell>
                      <TableCell className="text-right text-xs tabular-nums">
                        {c.orders}
                      </TableCell>
                      <TableCell className="text-right text-xs font-semibold tabular-nums">
                        {formatINR(c.totalSpent)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          </div>
        </>
      )}
    </div>
  );
};
