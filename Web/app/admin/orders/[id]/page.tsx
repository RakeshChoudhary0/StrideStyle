"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, MessageSquarePlus, RotateCcw, Truck, XCircle } from "lucide-react";
import { toast } from "sonner";
import { adminApi } from "@/lib/api";
import { formatDateTime, formatINR } from "@/lib/format";
import type { OrderDetailData, OrderStatus } from "@/types";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { StatusBadge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";

const STATUS_OPTIONS: OrderStatus[] = ["placed", "packed", "shipped", "delivered", "cancelled", "returned"];

function AdminOrderDetailPageInner() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  const [data, setData] = useState<OrderDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<OrderStatus>("placed");
  const [note, setNote] = useState("");
  const [tracking, setTracking] = useState("");
  const [noteText, setNoteText] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await adminApi.getOrder(id);
      setData(result);
      setStatus(result.order.orderStatus);
      setTracking(result.order.trackingNumber ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load order.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true);
    try {
      await action();
      toast.success(message);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-48" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Skeleton className="h-64 w-full lg:col-span-2" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        <p>{error ?? "Order not found."}</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>Retry</Button>
      </div>
    );
  }

  const { order, customer, shippingAddress, items, history } = data;
  const address = shippingAddress as Record<string, unknown>;
  const addr = (key: string) => (typeof address[key] === "string" ? (address[key] as string) : "");

  return (
    <div className="space-y-5">
      <div>
        <button type="button" onClick={() => router.push("/admin/orders")} className="mb-2 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-950">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to orders
        </button>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-black tracking-tight text-zinc-950">Order #{order.orderNumber}</h1>
          <StatusBadge status={order.orderStatus} />
          <StatusBadge status={order.paymentStatus} />
        </div>
        <p className="mt-1 text-xs text-zinc-500">Placed {formatDateTime(order.createdAt)} · {order.paymentMethod.toUpperCase()}</p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader><CardTitle>Items ({items.length})</CardTitle></CardHeader>
            <div className="divide-y divide-zinc-100">
              {items.map((item) => (
                <div key={item.id} className="flex items-center gap-3 px-5 py-3">
                  <div className="h-14 w-12 shrink-0 overflow-hidden border border-zinc-200 bg-zinc-100">
                    {item.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.image} alt={item.productName} className="h-full w-full object-cover" />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-zinc-950">{item.productName}</p>
                    <p className="text-[11px] text-zinc-500">{item.colorName} · Size {item.size} · SKU {item.sku} · Qty {item.quantity}</p>
                  </div>
                  <span className="text-xs font-bold tabular-nums text-zinc-950">{formatINR(item.price * item.quantity)}</span>
                </div>
              ))}
            </div>
            <div className="space-y-1.5 border-t border-zinc-200 bg-zinc-50 px-5 py-4 text-xs">
              <div className="flex justify-between"><span className="text-zinc-500">Subtotal</span><span className="font-semibold">{formatINR(order.subtotal)}</span></div>
              <div className="flex justify-between"><span className="text-zinc-500">Discount {order.couponCode ? `(${order.couponCode})` : ""}</span><span className="font-semibold text-emerald-700">−{formatINR(order.discountAmount)}</span></div>
              <div className="flex justify-between"><span className="text-zinc-500">Delivery</span><span className="font-semibold">{order.deliveryFee === 0 ? "Free" : formatINR(order.deliveryFee)}</span></div>
              <div className="flex justify-between border-t border-zinc-200 pt-1.5 text-sm font-black"><span>Total</span><span>{formatINR(order.totalAmount)}</span></div>
            </div>
          </Card>

          <Card>
            <CardHeader><CardTitle>Status History</CardTitle></CardHeader>
            <div className="space-y-3 p-5">
              {history.map((entry) => (
                <div key={entry.id} className="flex gap-3 text-xs">
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-accent" />
                  <div>
                    <p className="font-semibold capitalize text-zinc-950">{entry.status} <span className="ml-1 font-normal text-zinc-400">{formatDateTime(entry.createdAt)}</span></p>
                    <p className="mt-0.5 text-zinc-500">{entry.note}</p>
                  </div>
                </div>
              ))}
              {history.length === 0 && <p className="text-xs text-zinc-400">No history yet.</p>}
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader><CardTitle>Customer</CardTitle></CardHeader>
            <CardContent className="space-y-1 text-xs">
              <p className="font-semibold text-zinc-950">{customer?.name ?? "Guest Customer"}</p>
              <p className="text-zinc-500">{customer?.email ?? "No email"}</p>
              <p className="text-zinc-500">{customer?.phone ?? "No phone"}</p>
              {customer && (
                <Button variant="outline" size="sm" className="mt-3" onClick={() => router.push(`/admin/customers/${customer.id}`)}>View Customer</Button>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Shipping Address</CardTitle></CardHeader>
            <CardContent className="text-xs leading-relaxed text-zinc-600">
              <p className="font-semibold text-zinc-950">{addr("fullName")}</p>
              <p>{addr("addressLine1")}{addr("addressLine2") ? `, ${addr("addressLine2")}` : ""}</p>
              <p>{addr("city")}, {addr("state")} — {addr("pincode")}</p>
              <p>{addr("country")} · {addr("phone")}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Update Fulfillment</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <Select
                label="Order Status"
                value={status}
                onChange={(event) => setStatus(event.target.value as OrderStatus)}
                options={STATUS_OPTIONS.map((value) => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) }))}
              />
              <Input label="Tracking Number" value={tracking} onChange={(event) => setTracking(event.target.value)} placeholder="AWB / courier tracking" />
              <Textarea label="Note" rows={2} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Optional note for history" />
              <Button
                className="w-full"
                size="sm"
                isLoading={busy}
                onClick={() => void run(() => adminApi.updateOrderStatus(id, status, note || undefined, tracking || undefined), "Order status updated")}
              >
                <Truck className="h-3.5 w-3.5" /> Update Status
              </Button>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => void run(() => adminApi.markOrderPaid(id), "Order marked as paid")}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Mark Paid
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm("Cancel this order?")) void run(() => adminApi.cancelOrder(id, "Cancelled by admin."), "Order cancelled");
                  }}
                >
                  <XCircle className="h-3.5 w-3.5" /> Cancel
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="col-span-2"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm("Issue a full refund for this order?")) void run(() => adminApi.refundOrder(id, "Refund issued by admin."), "Refund issued");
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Refund Order
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Internal Notes</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <input
                  value={noteText}
                  onChange={(event) => setNoteText(event.target.value)}
                  placeholder="Add an internal note..."
                  className="w-full border border-zinc-300 px-3 py-2 text-xs focus:border-zinc-950 focus:outline-none"
                />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!noteText.trim() || busy}
                  onClick={() => void run(async () => { await adminApi.addOrderNote(id, noteText.trim()); setNoteText(""); }, "Note added")}
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                </Button>
              </div>
              <div className="space-y-2">
                {order.internalNotes.map((entry, index) => (
                  <p key={index} className="border border-zinc-200 bg-zinc-50 p-2.5 text-xs text-zinc-600">{entry}</p>
                ))}
                {order.internalNotes.length === 0 && <p className="text-xs text-zinc-400">No internal notes.</p>}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function AdminOrderDetailPage() {
  return (
    <Suspense fallback={<div className="space-y-4"><div className="h-10 w-48 animate-pulse bg-zinc-100" /><div className="h-64 w-full animate-pulse bg-zinc-100" /></div>}>
      <AdminOrderDetailPageInner />
    </Suspense>
  );
}
