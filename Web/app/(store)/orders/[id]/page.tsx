"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Circle, Package, Truck, XCircle } from "lucide-react";
import { storeApi } from "@/lib/api";
import { formatDateTime, formatINR } from "@/lib/format";
import { useCustomerAuth } from "@/store/auth";
import AuthPanel from "@/components/store/AuthPanel";
import type { OrderDetailData, OrderHistory, OrderItem, OrderStatus } from "@/types";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";

const STEPS: OrderStatus[] = ["placed", "packed", "shipped", "delivered"];

function stepIndex(status: OrderStatus) {
  const index = STEPS.indexOf(status);
  return index === -1 ? 0 : index;
}

function OrderTrackingPageInner() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params?.id) ? params.id[0] : params?.id ?? "";
  const router = useRouter();
  const session = useCustomerAuth((state) => state.session);
  const hasHydrated = useCustomerAuth((state) => state.hasHydrated);

  const [data, setData] = useState<OrderDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session?.accessToken || !id) return;
    setLoading(true);
    setError(null);
    try {
      const result = await storeApi.getOrder(id);
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load this order.");
    } finally {
      setLoading(false);
    }
  }, [id, session?.accessToken]);

  useEffect(() => {
    if (hasHydrated && session?.accessToken) void load();
    if (hasHydrated && !session) setLoading(false);
  }, [hasHydrated, session, load]);

  if (!hasHydrated) {
    return (
      <div className="mx-auto w-full max-w-[900px] px-4 pb-32 pt-24 sm:px-6 md:pt-32">
        <Skeleton className="mb-4 h-10 w-56" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!session) return <AuthPanel next={`/orders/${id}`} />;

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-[900px] px-4 pb-32 pt-24 sm:px-6 md:pt-32">
        <Skeleton className="mb-4 h-10 w-56" />
        <Skeleton className="mb-4 h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto w-full max-w-[900px] px-4 pb-32 pt-24 sm:px-6 md:pt-32">
        <div className="border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          <p>{error ?? "Order not found."}</p>
          <div className="mt-3 flex gap-2">
            <Button variant="outline" size="sm" onClick={() => void load()}>
              Retry
            </Button>
            <Button size="sm" onClick={() => router.push("/account")}>
              Back to Account
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const { order, shippingAddress, items, history } = data;
  const address = shippingAddress as Record<string, unknown>;
  const addr = (key: string) => (typeof address[key] === "string" ? (address[key] as string) : "");
  const currentStep = stepIndex(order.orderStatus);
  const cancelled = order.orderStatus === "cancelled" || order.orderStatus === "returned";

  return (
    <div className="mx-auto w-full max-w-[900px] px-4 pb-32 pt-20 sm:px-6 md:pt-28">
      <Link
        href="/account"
        className="mb-5 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-text-muted hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to account
      </Link>

      <div className="mb-6 border-b border-border pb-5">
        <p className="mb-2 text-xs font-bold uppercase tracking-widest text-text-muted">Order Tracking</p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
            Order #{order.orderNumber}
          </h1>
          <StatusBadge status={order.orderStatus} />
          <StatusBadge status={order.paymentStatus} />
        </div>
        <p className="mt-2 text-xs text-text-muted">
          Placed {formatDateTime(order.createdAt)} · {order.paymentMethod.toUpperCase()} · {formatINR(order.totalAmount)}
        </p>
      </div>

      {/* Progress */}
      <section className="mb-6 border border-border bg-surface p-5">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-foreground">Delivery progress</h2>
        {cancelled ? (
          <div className="flex items-center gap-3 text-sm text-accent-sale">
            <XCircle className="h-5 w-5" />
            <span className="font-semibold capitalize">{order.orderStatus}</span>
          </div>
        ) : (
          <ol className="grid grid-cols-4 gap-2">
            {STEPS.map((step, index) => {
              const done = index <= currentStep;
              const active = index === currentStep;
              return (
                <li key={step} className="flex flex-col items-center gap-2 text-center">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-full border ${
                      done ? "border-foreground bg-foreground text-background" : "border-border bg-surface text-text-muted"
                    } ${active ? "ring-2 ring-accent ring-offset-2" : ""}`}
                  >
                    {done ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
                  </span>
                  <span className={`text-[10px] font-bold uppercase tracking-wider ${done ? "text-foreground" : "text-text-muted"}`}>
                    {step}
                  </span>
                </li>
              );
            })}
          </ol>
        )}

        {order.trackingNumber && (
          <p className="mt-4 border-t border-border pt-3 text-xs text-text-secondary">
            Tracking number: <span className="font-bold text-foreground">{order.trackingNumber}</span>
          </p>
        )}
      </section>

      {/* Items */}
      <section className="mb-6 border border-border bg-surface">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-foreground">Items ({items.length})</h2>
        </div>
        <div className="divide-y divide-border">
          {items.map((item: OrderItem) => (
            <div key={item.id} className="flex items-center gap-3 px-5 py-3">
              <div className="h-14 w-12 shrink-0 overflow-hidden border border-border bg-surface-muted">
                {item.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.image} alt={item.productName} className="h-full w-full object-cover" />
                ) : (
                  <Package className="m-auto h-5 w-5 text-text-muted" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-foreground">{item.productName}</p>
                <p className="text-[11px] text-text-muted">{item.colorName} · Size {item.size} · Qty {item.quantity}</p>
              </div>
              <span className="text-xs font-bold tabular-nums text-foreground">{formatINR(item.price * item.quantity)}</span>
            </div>
          ))}
        </div>
        <div className="space-y-1.5 border-t border-border bg-surface-muted px-5 py-4 text-xs">
          <div className="flex justify-between">
            <span className="text-text-muted">Subtotal</span>
            <span className="font-semibold text-foreground">{formatINR(order.subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-muted">Discount {order.couponCode ? `(${order.couponCode})` : ""}</span>
            <span className="font-semibold text-success">−{formatINR(order.discountAmount)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-muted">Delivery</span>
            <span className="font-semibold text-foreground">{order.deliveryFee === 0 ? "Free" : formatINR(order.deliveryFee)}</span>
          </div>
          <div className="flex justify-between border-t border-border pt-1.5 text-sm font-black">
            <span className="text-foreground">Total</span>
            <span className="text-foreground">{formatINR(order.totalAmount)}</span>
          </div>
        </div>
      </section>

      {/* Shipping address */}
      <section className="mb-6 border border-border bg-surface p-5">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-foreground">Shipping address</h2>
        <div className="text-xs leading-relaxed text-text-secondary">
          <p className="font-semibold text-foreground">{addr("fullName")}</p>
          <p>
            {addr("addressLine1")}
            {addr("addressLine2") ? `, ${addr("addressLine2")}` : ""}
          </p>
          <p>
            {addr("city")}, {addr("state")} — {addr("pincode")}
          </p>
          <p>
            {addr("country")} · {addr("phone")}
          </p>
        </div>
      </section>

      {/* History */}
      <section className="mb-6 border border-border bg-surface p-5">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-foreground">Status history</h2>
        <div className="space-y-3">
          {history.length === 0 ? (
            <p className="text-xs text-text-muted">No updates yet.</p>
          ) : (
            history.map((entry: OrderHistory) => (
              <div key={entry.id} className="flex gap-3 text-xs">
                <Truck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                <div>
                  <p className="font-semibold capitalize text-foreground">
                    {entry.status} <span className="ml-1 font-normal text-text-muted">{formatDateTime(entry.createdAt)}</span>
                  </p>
                  {entry.note && <p className="mt-0.5 text-text-secondary">{entry.note}</p>}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Link
          href="/account"
          className="flex items-center justify-center border border-border px-5 py-3 text-xs font-bold uppercase tracking-wider text-foreground hover:border-foreground"
        >
          Back to Account
        </Link>
        <Link
          href="/store"
          className="flex items-center justify-center bg-foreground px-5 py-3 text-xs font-bold uppercase tracking-wider text-background hover:opacity-90"
        >
          Continue Shopping
        </Link>
      </div>
    </div>
  );
}

export default function OrderTrackingPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-[900px] px-4 pb-32 pt-24 sm:px-6 md:pt-32">
          <div className="mb-4 h-10 w-56 animate-pulse bg-surface-muted" />
          <div className="h-64 w-full animate-pulse bg-surface-muted" />
        </div>
      }
    >
      <OrderTrackingPageInner />
    </Suspense>
  );
}
