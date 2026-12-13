import * as React from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { RowSelectionState } from "@tanstack/react-table";
import { Download, Printer, Search } from "lucide-react";
import { toast } from "sonner";
import { bulkUpdateOrders, getOrders } from "@/services/api";
import { exportToCsv, formatDateShort, formatINR } from "@/lib/utils";
import type {
  OrderStatus,
  OrderSummary,
  PaymentMethod,
  PaymentStatus,
} from "@/types";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { DataTable, type DataTableColumnDef } from "@/components/ui/DataTable";
import { DateRangePicker } from "@/components/ui/DateRangePicker";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Select } from "@/components/ui/Select";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { Tabs } from "@/components/ui/Tabs";
import { StatusBadge } from "@/components/ui/Badge";

const methodLabel: Record<PaymentMethod, string> = {
  upi: "UPI",
  card: "Card",
  cod: "COD",
  netbanking: "NetBanking",
};

export const OrdersPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const initialTab = (searchParams.get("status") as OrderStatus | "all") || "all";
  const [orderStatus, setOrderStatus] = React.useState<OrderStatus | "all">(
    initialTab
  );
  const [search, setSearch] = React.useState("");
  const [paymentStatus, setPaymentStatus] = React.useState<PaymentStatus | "all">(
    "all"
  );
  const [paymentMethod, setPaymentMethod] = React.useState<PaymentMethod | "all">(
    "all"
  );
  const [dateFrom, setDateFrom] = React.useState("");
  const [dateTo, setDateTo] = React.useState("");
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});
  const [printSlipsOpen, setPrintSlipsOpen] = React.useState(false);

  const { data, isLoading } = useQuery({
    queryKey: [
      "orders",
      { orderStatus, search, paymentStatus, paymentMethod, dateFrom, dateTo },
    ],
    queryFn: () =>
      getOrders({
        orderStatus,
        search,
        paymentStatus,
        paymentMethod,
        dateFrom,
        dateTo,
      }),
  });

  const bulkMutation = useMutation({
    mutationFn: ({ ids, status }: { ids: string[]; status: OrderStatus }) =>
      bulkUpdateOrders(ids, status),
    onSuccess: () => {
      setRowSelection({});
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Orders updated");
    },
  });

  const orders = data?.orders ?? [];
  const counts = data?.counts ?? {
    all: 0,
    placed: 0,
    packed: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
    returned: 0,
  };

  const selectedIds = Object.keys(rowSelection).filter((k) => rowSelection[k]);
  const selectedOrders = orders.filter((o) => selectedIds.includes(o.id));

  const handleTabChange = (val: string) => {
    const next = val as OrderStatus | "all";
    setOrderStatus(next);
    setRowSelection({});
    if (next === "all") {
      searchParams.delete("status");
      setSearchParams(searchParams);
    } else {
      setSearchParams({ status: next });
    }
  };

  const handleExportCsv = () => {
    exportToCsv(
      `stridestyle-orders-${orderStatus}.csv`,
      orders.map((o) => ({
        OrderID: o.id,
        Customer: o.customerName,
        Phone: o.customerPhone,
        Items: o.itemsCount,
        TotalINR: o.totalAmount,
        PaymentMethod: methodLabel[o.paymentMethod],
        PaymentStatus: o.paymentStatus,
        OrderStatus: o.orderStatus,
        PlacedDate: formatDateShort(o.createdAt),
      }))
    );
    toast.success(`Exported ${orders.length} orders to CSV`);
  };

  const columns: DataTableColumnDef<OrderSummary>[] = [
    {
      id: "select",
      header: ({ table }) => (
        <Checkbox
          checked={table.getIsAllPageRowsSelected()}
          indeterminate={table.getIsSomePageRowsSelected()}
          onChange={(val) => table.toggleAllPageRowsSelected(val)}
          ariaLabel="Select all orders"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onChange={(val) => row.toggleSelected(val)}
          ariaLabel={`Select order ${row.original.id}`}
        />
      ),
      enableSorting: false,
    },
    {
      accessorKey: "id",
      header: "Order ID",
      cell: ({ row }) => (
        <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
          #{row.original.id}
        </span>
      ),
    },
    {
      accessorKey: "customerName",
      header: "Customer",
      cell: ({ row }) => (
        <div>
          <p className="text-xs font-medium text-[var(--text-primary)]">
            {row.original.customerName}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
            {row.original.customerPhone}
          </p>
        </div>
      ),
    },
    {
      accessorKey: "itemsCount",
      header: "Items",
      cell: ({ row }) => (
        <span className="text-xs tabular-nums text-[var(--text-secondary)]">
          {row.original.itemsCount} item{row.original.itemsCount > 1 ? "s" : ""}
        </span>
      ),
    },
    {
      accessorKey: "totalAmount",
      header: "Total",
      cell: ({ row }) => (
        <span className="text-xs font-semibold tabular-nums">
          {formatINR(row.original.totalAmount)}
        </span>
      ),
    },
    {
      accessorKey: "paymentMethod",
      header: "Method",
      cell: ({ row }) => (
        <span className="text-xs font-medium text-[var(--text-secondary)]">
          {methodLabel[row.original.paymentMethod]}
        </span>
      ),
    },
    {
      accessorKey: "paymentStatus",
      header: "Payment",
      cell: ({ row }) => <StatusBadge status={row.original.paymentStatus} />,
    },
    {
      accessorKey: "orderStatus",
      header: "Status",
      cell: ({ row }) => <StatusBadge status={row.original.orderStatus} />,
    },
    {
      id: "createdAt",
      accessorFn: (row) => row.createdAt.getTime(),
      header: "Date",
      cell: ({ row }) => (
        <span className="text-xs text-[var(--text-secondary)] tabular-nums whitespace-nowrap">
          {formatDateShort(row.original.createdAt)}
        </span>
      ),
    },
    {
      id: "actions",
      header: "",
      enableSorting: false,
      cell: ({ row }) => (
        <div className="text-right">
          <Button
            variant="outline"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/orders/${row.original.id}`);
            }}
          >
            View
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Orders"
        description="Track customer orders, fulfillment stages, payments, and shipping dispatches."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={orders.length === 0}
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        }
      />

      <Tabs
        value={orderStatus}
        onChange={handleTabChange}
        items={[
          { value: "all", label: "All", count: counts.all },
          { value: "placed", label: "Placed", count: counts.placed },
          { value: "packed", label: "Packed", count: counts.packed },
          { value: "shipped", label: "Shipped", count: counts.shipped },
          { value: "delivered", label: "Delivered", count: counts.delivered },
          { value: "cancelled", label: "Cancelled", count: counts.cancelled },
          { value: "returned", label: "Returned", count: counts.returned },
        ]}
      />

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[220px]">
            <Input
              placeholder="Search order ID, customer name, or phone..."
              leftIcon={<Search className="h-3.5 w-3.5" />}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="w-40">
            <Select
              aria-label="Filter by payment status"
              value={paymentStatus}
              onChange={(e) =>
                setPaymentStatus(e.target.value as PaymentStatus | "all")
              }
              options={[
                { value: "all", label: "Payment: All" },
                { value: "paid", label: "Paid" },
                { value: "pending", label: "Pending" },
                { value: "failed", label: "Failed" },
                { value: "refunded", label: "Refunded" },
              ]}
            />
          </div>
          <div className="w-40">
            <Select
              aria-label="Filter by payment method"
              value={paymentMethod}
              onChange={(e) =>
                setPaymentMethod(e.target.value as PaymentMethod | "all")
              }
              options={[
                { value: "all", label: "Method: All" },
                { value: "upi", label: "UPI" },
                { value: "card", label: "Card" },
                { value: "cod", label: "COD" },
                { value: "netbanking", label: "NetBanking" },
              ]}
            />
          </div>
          <DateRangePicker
            from={dateFrom}
            to={dateTo}
            onFromChange={setDateFrom}
            onToChange={setDateTo}
          />
          {(search ||
            paymentStatus !== "all" ||
            paymentMethod !== "all" ||
            dateFrom ||
            dateTo) && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setPaymentStatus("all");
                setPaymentMethod("all");
                setDateFrom("");
                setDateTo("");
              }}
              className="text-xs font-medium text-[#4F46E5] hover:underline cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </Card>

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-indigo-200 bg-indigo-50/70 px-4 py-2.5 dark:border-indigo-900/60 dark:bg-indigo-950/35">
          <span className="text-xs font-semibold text-indigo-900 dark:text-indigo-200 tabular-nums">
            {selectedIds.length} order{selectedIds.length > 1 ? "s" : ""} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              isLoading={bulkMutation.isPending}
              onClick={() =>
                bulkMutation.mutate({ ids: selectedIds, status: "packed" })
              }
            >
              Mark as Packed
            </Button>
            <Button
              size="sm"
              variant="outline"
              isLoading={bulkMutation.isPending}
              onClick={() =>
                bulkMutation.mutate({ ids: selectedIds, status: "shipped" })
              }
            >
              Mark as Shipped
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setPrintSlipsOpen(true)}
            >
              <Printer className="h-3.5 w-3.5" />
              Print Packing Slips
            </Button>
          </div>
        </div>
      )}

      {isLoading ? (
        <TableSkeleton rows={8} cols={8} />
      ) : orders.length === 0 ? (
        <EmptyState
          title="No orders found"
          description="Try widening your date range or resetting the active payment and status filters."
          actionLabel="View All Orders"
          onAction={() => {
            handleTabChange("all");
            setSearch("");
            setPaymentStatus("all");
            setPaymentMethod("all");
            setDateFrom("");
            setDateTo("");
          }}
        />
      ) : (
        <DataTable
          data={orders}
          columns={columns}
          getRowId={(r) => r.id}
          enableRowSelection
          rowSelection={rowSelection}
          onRowSelectionChange={setRowSelection}
          onRowClick={(row) => navigate(`/orders/${row.id}`)}
        />
      )}

      {/* Bulk Packing Slips Preview Modal */}
      <Dialog
        open={printSlipsOpen}
        onOpenChange={setPrintSlipsOpen}
        title={`Packing Slips (${selectedOrders.length})`}
        maxWidth="2xl"
      >
        <div className="space-y-4">
          {selectedOrders.map((o) => (
            <div
              key={o.id}
              className="rounded-[10px] border border-[var(--border-subtle)] p-4 space-y-2 text-xs"
            >
              <div className="flex justify-between items-center border-b border-[var(--border-subtle)] pb-2">
                <span className="font-mono font-bold text-sm">
                  STRIDESTYLE · ORDER #{o.id}
                </span>
                <span className="tabular-nums">{formatDateShort(o.createdAt)}</span>
              </div>
              <div className="flex justify-between">
                <div>
                  <p className="font-semibold">{o.customerName}</p>
                  <p className="text-[var(--text-muted)]">{o.customerPhone}</p>
                </div>
                <div className="text-right">
                  <p>Items: {o.itemsCount}</p>
                  <p className="font-semibold tabular-nums">
                    {formatINR(o.totalAmount)} ({methodLabel[o.paymentMethod]})
                  </p>
                </div>
              </div>
            </div>
          ))}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setPrintSlipsOpen(false)}>
              Close
            </Button>
            <Button onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print All
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};
