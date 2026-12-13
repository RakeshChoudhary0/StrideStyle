import * as React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  CreditCard,
  MapPin,
  Package,
  Printer,
  RotateCcw,
  Truck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  addOrderNote,
  cancelOrder,
  getOrder,
  markOrderPaid,
  refundOrder,
  updateOrderStatus,
} from "@/services/api";
import { formatDateTime, formatINR } from "@/lib/utils";
import type { OrderStatus } from "@/types";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { ConfirmDialog, Dialog } from "@/components/ui/Dialog";
import { Input, Label, Textarea } from "@/components/ui/Input";
import { SafeImage } from "@/components/ui/SafeImage";
import { Select } from "@/components/ui/Select";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/Badge";

const TIMELINE_STEPS: Array<{ status: OrderStatus; label: string }> = [
  { status: "placed", label: "Placed" },
  { status: "packed", label: "Packed" },
  { status: "shipped", label: "Shipped" },
  { status: "delivered", label: "Delivered" },
];

export const OrderDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [selectedStatus, setSelectedStatus] = React.useState<OrderStatus>("placed");
  const [statusModalOpen, setStatusModalOpen] = React.useState(false);
  const [statusNote, setStatusNote] = React.useState("");
  const [trackingInput, setTrackingInput] = React.useState("");

  const [noteInput, setNoteInput] = React.useState("");
  const [cancelConfirmOpen, setCancelConfirmOpen] = React.useState(false);
  const [refundConfirmOpen, setRefundConfirmOpen] = React.useState(false);
  const [printMode, setPrintMode] = React.useState<"invoice" | "packing" | null>(
    null
  );

  const { data, isLoading, isError } = useQuery({
    queryKey: ["order", id],
    queryFn: () => getOrder(id!),
    enabled: Boolean(id),
  });

  React.useEffect(() => {
    if (data) {
      setSelectedStatus(data.order.orderStatus);
      setTrackingInput(data.order.trackingNumber ?? "");
    }
  }, [data]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["order", id] });
    queryClient.invalidateQueries({ queryKey: ["orders"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const statusMutation = useMutation({
    mutationFn: () =>
      updateOrderStatus(id!, selectedStatus, statusNote, trackingInput),
    onSuccess: () => {
      setStatusModalOpen(false);
      setStatusNote("");
      invalidate();
      toast.success(`Order status updated to ${selectedStatus}`);
    },
  });

  const paidMutation = useMutation({
    mutationFn: () => markOrderPaid(id!),
    onSuccess: () => {
      invalidate();
      toast.success("Payment marked as Paid");
    },
  });

  const addNoteMutation = useMutation({
    mutationFn: () => addOrderNote(id!, noteInput.trim()),
    onSuccess: () => {
      setNoteInput("");
      invalidate();
      toast.success("Internal note saved");
    },
  });

  const cancelMutation = useMutation({
    mutationFn: () => cancelOrder(id!, "Cancelled from admin console."),
    onSuccess: () => {
      setCancelConfirmOpen(false);
      invalidate();
      toast.success("Order cancelled");
    },
  });

  const refundMutation = useMutation({
    mutationFn: () => refundOrder(id!, "Full refund processed by administrator."),
    onSuccess: () => {
      setRefundConfirmOpen(false);
      invalidate();
      toast.success("Refund issued");
    },
  });

  if (isLoading) return <DashboardSkeleton />;

  if (isError || !data) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm font-medium">Order not found.</p>
        <Button size="sm" className="mt-3" onClick={() => navigate("/orders")}>
          Back to Orders
        </Button>
      </Card>
    );
  }

  const { order, customer, shippingAddress, billingAddress, items, history } = data;

  const isTerminalAlt =
    order.orderStatus === "cancelled" || order.orderStatus === "returned";
  const currentIdx = TIMELINE_STEPS.findIndex(
    (s) => s.status === order.orderStatus
  );

  return (
    <div className="space-y-6">
      <div className="no-print">
        <button
          type="button"
          onClick={() => navigate("/orders")}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Orders
        </button>
      </div>

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-semibold tracking-tight font-mono">
              #{order.id}
            </h1>
            <StatusBadge status={order.orderStatus} />
            <StatusBadge status={order.paymentStatus} />
          </div>
          <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
            Placed on {formatDateTime(order.createdAt)}
            {order.trackingNumber && ` · AWB ${order.trackingNumber}`}
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2.5">
          <div className="w-40">
            <Select
              aria-label="Order status"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value as OrderStatus)}
              options={[
                { value: "placed", label: "Placed" },
                { value: "packed", label: "Packed" },
                { value: "shipped", label: "Shipped" },
                { value: "delivered", label: "Delivered" },
                { value: "cancelled", label: "Cancelled" },
                { value: "returned", label: "Returned" },
              ]}
            />
          </div>
          <Button size="sm" onClick={() => setStatusModalOpen(true)}>
            Update Status
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPrintMode("invoice")}
          >
            <Printer className="h-4 w-4" />
            Print Invoice
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPrintMode("packing")}
          >
            <Package className="h-4 w-4" />
            Packing Slip
          </Button>
        </div>
      </div>

      {/* Horizontal Status Timeline */}
      <Card className="p-5">
        {isTerminalAlt ? (
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-full ${
                  order.orderStatus === "cancelled"
                    ? "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"
                    : "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                }`}
              >
                {order.orderStatus === "cancelled" ? (
                  <XCircle className="h-4 w-4" />
                ) : (
                  <RotateCcw className="h-4 w-4" />
                )}
              </div>
              <div>
                <p className="text-sm font-semibold capitalize">
                  Order {order.orderStatus}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Updated {formatDateTime(order.updatedAt)}
                </p>
              </div>
            </div>
            <StatusBadge status={order.orderStatus} />
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {TIMELINE_STEPS.map((step, idx) => {
              const completed = idx <= currentIdx;
              const isCurrent = idx === currentIdx;
              const historyMatch = history.find((h) => h.status === step.status);
              return (
                <div key={step.status} className="relative flex flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold transition-colors shrink-0 ${
                        completed
                          ? "bg-[#4F46E5] text-white"
                          : "border border-[var(--border-subtle)] bg-[var(--bg-muted)] text-[var(--text-muted)]"
                      } ${isCurrent ? "ring-4 ring-indigo-500/20" : ""}`}
                    >
                      {completed ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                    </span>
                    <div className="h-0.5 flex-1 bg-[var(--border-subtle)] hidden sm:block">
                      {idx < currentIdx && (
                        <div className="h-full w-full bg-[#4F46E5]" />
                      )}
                    </div>
                  </div>
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    {step.label}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                    {historyMatch ? formatDateTime(historyMatch.createdAt) : "Pending"}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Main 2-Column Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left Column (2/3) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Items Card */}
          <Card>
            <CardHeader>
              <CardTitle>Order Items ({items.length})</CardTitle>
            </CardHeader>
            <div className="divide-y divide-[var(--border-subtle)]">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 px-5 py-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <SafeImage
                      src={item.image}
                      alt={item.productName}
                      className="h-14 w-14 rounded-[8px] shrink-0"
                    />
                    <div className="min-w-0">
                      <Link
                        to={`/products/${item.productId}/edit`}
                        className="text-sm font-semibold text-[var(--text-primary)] hover:text-[#4F46E5] truncate block"
                      >
                        {item.productName}
                      </Link>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">
                        {item.colorName} · Size {item.size}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5 tabular-nums">
                        {formatINR(item.price)} × {item.quantity}
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-semibold tabular-nums shrink-0">
                    {formatINR(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          {/* Payment Summary */}
          <Card>
            <CardHeader>
              <CardTitle>Payment Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              <div className="flex justify-between text-[var(--text-secondary)]">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatINR(order.subtotal)}</span>
              </div>
              <div className="flex justify-between text-[var(--text-secondary)]">
                <span>Delivery Fee</span>
                <span className="tabular-nums">
                  {order.deliveryFee === 0 ? "Free" : formatINR(order.deliveryFee)}
                </span>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span>Promo Discount</span>
                  <span className="tabular-nums">-{formatINR(order.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between pt-3 border-t border-[var(--border-subtle)] text-base font-semibold">
                <span>Total Paid</span>
                <span className="tabular-nums">{formatINR(order.totalAmount)}</span>
              </div>
            </CardContent>
          </Card>

          {/* Activity History */}
          <Card>
            <CardHeader>
              <CardTitle>Activity History</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {history.map((entry) => (
                  <div key={entry.id} className="flex items-start gap-3">
                    <span className="mt-1.5 h-2 w-2 rounded-full bg-[#4F46E5] shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold capitalize">
                          {entry.status}
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                          {formatDateTime(entry.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                        {entry.note}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column (1/3) */}
        <div className="space-y-5">
          {/* Customer Card */}
          <Card>
            <CardHeader>
              <CardTitle>Customer</CardTitle>
              <Link
                to={`/customers/${customer.id}`}
                className="text-xs font-medium text-[#4F46E5] hover:underline"
              >
                View Profile
              </Link>
            </CardHeader>
            <CardContent className="space-y-1.5 text-xs">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                {customer.name}
              </p>
              <p className="text-[var(--text-secondary)]">{customer.email}</p>
              <p className="text-[var(--text-secondary)] tabular-nums">
                {customer.phone}
              </p>
            </CardContent>
          </Card>

          {/* Shipping & Billing Addresses */}
          <Card>
            <CardHeader>
              <CardTitle>Shipping Address</CardTitle>
              <MapPin className="h-4 w-4 text-[var(--text-muted)]" />
            </CardHeader>
            <CardContent className="space-y-4 text-xs leading-relaxed text-[var(--text-secondary)]">
              <div>
                <p className="font-semibold text-[var(--text-primary)]">
                  {shippingAddress.fullName}
                </p>
                <p>{shippingAddress.addressLine1}</p>
                {shippingAddress.addressLine2 && <p>{shippingAddress.addressLine2}</p>}
                <p>
                  {shippingAddress.city}, {shippingAddress.state} –{" "}
                  <span className="font-mono">{shippingAddress.pincode}</span>
                </p>
                <p>{shippingAddress.country}</p>
                <p className="mt-1 tabular-nums">{shippingAddress.phone}</p>
              </div>

              {billingAddress && (
                <div className="pt-3 border-t border-[var(--border-subtle)]">
                  <p className="font-semibold text-[var(--text-primary)] mb-1">
                    Billing Address
                  </p>
                  <p>
                    {billingAddress.id === shippingAddress.id
                      ? "Same as shipping address"
                      : `${billingAddress.addressLine1}, ${billingAddress.city} ${billingAddress.pincode}`}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Payment Info */}
          <Card>
            <CardHeader>
              <CardTitle>Payment</CardTitle>
              <CreditCard className="h-4 w-4 text-[var(--text-muted)]" />
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-secondary)]">Method</span>
                <span className="font-semibold uppercase">{order.paymentMethod}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-secondary)]">Status</span>
                <StatusBadge status={order.paymentStatus} />
              </div>
              {order.paymentStatus === "pending" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full mt-2"
                  isLoading={paidMutation.isPending}
                  onClick={() => paidMutation.mutate()}
                >
                  Mark as Paid
                </Button>
              )}
            </CardContent>
          </Card>

          {/* Internal Notes */}
          <Card className="no-print">
            <CardHeader>
              <CardTitle>Internal Notes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Input
                  placeholder="Add warehouse or courier note..."
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                />
                <Button
                  size="sm"
                  disabled={!noteInput.trim()}
                  isLoading={addNoteMutation.isPending}
                  onClick={() => addNoteMutation.mutate()}
                >
                  Save
                </Button>
              </div>
              {order.internalNotes.length > 0 ? (
                <ul className="space-y-2 pt-1">
                  {order.internalNotes.map((n, idx) => (
                    <li
                      key={idx}
                      className="rounded-[8px] bg-[var(--bg-muted)] px-3 py-2 text-xs text-[var(--text-secondary)]"
                    >
                      {n}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[11px] text-[var(--text-muted)]">
                  No internal notes added yet.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Danger Zone */}
          <Card className="no-print border-red-200/70 dark:border-red-900/40">
            <CardHeader>
              <CardTitle className="text-red-600 dark:text-red-400">
                Danger Zone
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              <Button
                variant="outline"
                size="sm"
                className="w-full text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                disabled={order.orderStatus === "cancelled"}
                onClick={() => setCancelConfirmOpen(true)}
              >
                Cancel Order
              </Button>
              <Button
                variant="danger"
                size="sm"
                className="w-full"
                disabled={order.paymentStatus === "refunded"}
                onClick={() => setRefundConfirmOpen(true)}
              >
                Issue Full Refund
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Update Status Dialog */}
      <Dialog
        open={statusModalOpen}
        onOpenChange={setStatusModalOpen}
        title="Update Order Status"
        description={`Move order #${order.id} to "${selectedStatus}".`}
      >
        <div className="space-y-4">
          {selectedStatus === "shipped" && (
            <div>
              <Label htmlFor="tracking-awb">Courier Tracking Number (AWB)</Label>
              <Input
                id="tracking-awb"
                leftIcon={<Truck className="h-4 w-4" />}
                placeholder="e.g. BLUEDART8842991"
                value={trackingInput}
                onChange={(e) => setTrackingInput(e.target.value)}
              />
            </div>
          )}
          <div>
            <Label htmlFor="status-note">Activity Note (Optional)</Label>
            <Textarea
              id="status-note"
              rows={3}
              placeholder="Add dispatch or QC details..."
              value={statusNote}
              onChange={(e) => setStatusNote(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setStatusModalOpen(false)}>
              Cancel
            </Button>
            <Button
              isLoading={statusMutation.isPending}
              onClick={() => statusMutation.mutate()}
            >
              Confirm Update
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Cancel & Refund Confirms */}
      <ConfirmDialog
        open={cancelConfirmOpen}
        onOpenChange={setCancelConfirmOpen}
        title="Cancel this order?"
        description={`Order #${order.id} will be marked as Cancelled and prepaid amounts flagged for refund.`}
        confirmLabel="Cancel Order"
        isLoading={cancelMutation.isPending}
        onConfirm={() => cancelMutation.mutate()}
      />

      <ConfirmDialog
        open={refundConfirmOpen}
        onOpenChange={setRefundConfirmOpen}
        title="Issue full refund?"
        description={`Refund ${formatINR(order.totalAmount)} back to ${customer.name}'s original ${order.paymentMethod.toUpperCase()} source.`}
        confirmLabel="Issue Refund"
        isLoading={refundMutation.isPending}
        onConfirm={() => refundMutation.mutate()}
      />

      {/* Clean Print Invoice / Packing Slip Modal */}
      <Dialog
        open={Boolean(printMode)}
        onOpenChange={(o) => !o && setPrintMode(null)}
        title={printMode === "invoice" ? `Tax Invoice · #${order.id}` : `Packing Slip · #${order.id}`}
        maxWidth="2xl"
      >
        <div className="space-y-5 text-xs">
          <div className="flex justify-between items-start border-b border-[var(--border-subtle)] pb-4">
            <div>
              <h2 className="text-lg font-bold tracking-tight">STRIDESTYLE INDIA</h2>
              <p className="text-[var(--text-muted)]">
                Lower Parel Creative Loft, Mumbai 400013 · GSTIN 27AABCS8912K1Z4
              </p>
            </div>
            <div className="text-right tabular-nums">
              <p className="font-mono font-bold">Order #{order.id}</p>
              <p className="text-[var(--text-muted)]">{formatDateTime(order.createdAt)}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="font-semibold mb-1">Ship To</p>
              <p>{shippingAddress.fullName}</p>
              <p>{shippingAddress.addressLine1}</p>
              <p>
                {shippingAddress.city}, {shippingAddress.state} {shippingAddress.pincode}
              </p>
              <p>{shippingAddress.phone}</p>
            </div>
            <div className="text-right">
              <p className="font-semibold mb-1">Payment</p>
              <p className="uppercase">{order.paymentMethod}</p>
              <p className="capitalize">Status: {order.paymentStatus}</p>
              {order.trackingNumber && <p className="font-mono">AWB: {order.trackingNumber}</p>}
            </div>
          </div>

          <table className="w-full border-collapse border border-[var(--border-subtle)]">
            <thead>
              <tr className="bg-[var(--bg-muted)]">
                <th className="border border-[var(--border-subtle)] p-2 text-left">Item</th>
                <th className="border border-[var(--border-subtle)] p-2 text-left">Color / Size</th>
                <th className="border border-[var(--border-subtle)] p-2 text-right">Qty</th>
                {printMode === "invoice" && (
                  <th className="border border-[var(--border-subtle)] p-2 text-right">Amount</th>
                )}
              </tr>
            </thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.id}>
                  <td className="border border-[var(--border-subtle)] p-2">{it.productName}</td>
                  <td className="border border-[var(--border-subtle)] p-2">
                    {it.colorName} / {it.size}
                  </td>
                  <td className="border border-[var(--border-subtle)] p-2 text-right tabular-nums">
                    {it.quantity}
                  </td>
                  {printMode === "invoice" && (
                    <td className="border border-[var(--border-subtle)] p-2 text-right tabular-nums">
                      {formatINR(it.price * it.quantity)}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>

          {printMode === "invoice" && (
            <div className="flex justify-end">
              <div className="w-56 space-y-1 tabular-nums">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatINR(order.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Shipping</span>
                  <span>{order.deliveryFee === 0 ? "Free" : formatINR(order.deliveryFee)}</span>
                </div>
                {order.discountAmount > 0 && (
                  <div className="flex justify-between">
                    <span>Discount</span>
                    <span>-{formatINR(order.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold border-t border-[var(--border-subtle)] pt-1">
                  <span>Grand Total</span>
                  <span>{formatINR(order.totalAmount)}</span>
                </div>
              </div>
            </div>
          )}

          <div className="no-print flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setPrintMode(null)}>
              Close
            </Button>
            <Button onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print Now
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};
