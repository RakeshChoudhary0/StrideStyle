"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, ChevronLeft, ShieldCheck } from "lucide-react";
import { storeApi } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { useCartStore } from "@/store/cart";
import { useCustomerAuth } from "@/store/auth";
import AuthPanel from "./AuthPanel";
import VerifyEmailPanel from "./VerifyEmailPanel";
import type { AddressInput, Order, OrderItem, PublicSettings, QuoteResult } from "@/types";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";

type RazorpayInstance = { open: () => void };
type RazorpayConstructor = new (options: Record<string, unknown>) => RazorpayInstance;

const RAZORPAY_SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";

function loadRazorpay(): Promise<RazorpayConstructor | null> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(null);
    const existing = (window as unknown as { Razorpay?: RazorpayConstructor }).Razorpay;
    if (existing) return resolve(existing);
    const script = document.createElement("script");
    script.src = RAZORPAY_SCRIPT;
    script.async = true;
    script.onload = () => resolve((window as unknown as { Razorpay?: RazorpayConstructor }).Razorpay ?? null);
    script.onerror = () => resolve(null);
    document.body.appendChild(script);
  });
}

const EMPTY_ADDRESS: AddressInput = {
  fullName: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  pincode: "",
  country: "India",
  type: "home",
  isDefault: true,
};

export default function CheckoutForm() {
  const searchParams = useSearchParams();
  const items = useCartStore((state) => state.items);
  const clear = useCartStore((state) => state.clear);
  const session = useCustomerAuth((state) => state.session);
  const hasHydrated = useCustomerAuth((state) => state.hasHydrated);

  const [address, setAddress] = useState<AddressInput>(EMPTY_ADDRESS);
  const [coupon, setCoupon] = useState(searchParams.get("coupon") ?? "");
  const [appliedCoupon, setAppliedCoupon] = useState(searchParams.get("coupon") ?? "");
  const [quote, setQuote] = useState<QuoteResult | null>(null);
  const [settings, setSettings] = useState<PublicSettings | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"cod" | "razorpay" | "stripe">("cod");
  const [error, setError] = useState<string | null>(null);
  const [couponMessage, setCouponMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<{ order: Order; items: OrderItem[]; paid: boolean } | null>(null);

  useEffect(() => {
    storeApi.getSettings().then((data) => {
      setSettings(data);
      if (!data.enableCOD) setPaymentMethod("razorpay");
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!session) return;
    storeApi.getAddresses().then((addresses) => {
      const preferred = addresses.find((entry) => entry.isDefault) ?? addresses[0];
      if (preferred) {
        setAddress({
          fullName: preferred.fullName,
          phone: preferred.phone,
          addressLine1: preferred.addressLine1,
          addressLine2: preferred.addressLine2 ?? "",
          city: preferred.city,
          state: preferred.state,
          pincode: preferred.pincode,
          country: preferred.country,
          type: preferred.type,
          isDefault: preferred.isDefault,
        });
      }
    }).catch(() => undefined);
  }, [session]);

  const loadQuote = useCallback(
    async (couponCode?: string) => {
      if (items.length === 0) return;
      try {
        const result = await storeApi.quote({
          items: items.map((item) => ({ variantId: item.variantId, size: item.size, quantity: item.quantity })),
          couponCode: couponCode || undefined,
        });
        setQuote(result);
        if (result.coupon && !result.coupon.applied) {
          setCouponMessage(result.coupon.message ?? "Coupon is not valid.");
          setAppliedCoupon("");
        } else if (result.coupon?.applied) {
          setCouponMessage(`Coupon ${result.coupon.code} applied — you saved ${formatINR(result.coupon.discount)}.`);
          setAppliedCoupon(result.coupon.code);
        } else {
          setCouponMessage(null);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not update order totals.");
      }
    },
    [items],
  );

  useEffect(() => {
    void loadQuote(appliedCoupon);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  const updateField = (field: keyof AddressInput, value: string) => {
    setAddress((prev) => ({ ...prev, [field]: value }));
  };

  if (success) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 pb-32 pt-24 sm:px-6 md:pt-32">
        <div className="border border-border bg-white p-6 sm:p-8">
          <div className="flex flex-col items-center text-center">
            <CheckCircle2 className="mb-3 h-12 w-12 text-emerald-600" />
            <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">Order placed</h1>
            <p className="mt-2 text-sm text-text-muted">
              Thank you. Your order <span className="font-bold text-foreground">#{success.order.orderNumber}</span> is confirmed.
            </p>
            <p className="mt-1 text-xs text-text-muted">
              Payment: {success.paid ? "Paid" : success.order.paymentMethod === "cod" ? "Cash on Delivery" : "Pending confirmation"}
            </p>
          </div>

          <div className="mt-6 divide-y divide-border border border-border">
            {success.items.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 p-3 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-bold text-foreground">{item.productName}</p>
                  <p className="text-text-muted">{item.colorName} · Size {item.size} · Qty {item.quantity}</p>
                </div>
                <span className="font-bold text-foreground">{formatINR(item.price * item.quantity)}</span>
              </div>
            ))}
            <div className="flex items-center justify-between p-3 text-sm font-black">
              <span>Total</span>
              <span>{formatINR(success.order.totalAmount)}</span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Link href={`/orders/${success.order.id}`} className="flex items-center justify-center bg-foreground px-5 py-3 text-xs font-bold uppercase tracking-wider text-background hover:opacity-90">
              Track Order
            </Link>
            <Link href="/store" className="flex items-center justify-center border border-border px-5 py-3 text-xs font-bold uppercase tracking-wider text-foreground hover:border-foreground">
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-32 text-center">
        <h1 className="text-2xl font-black uppercase tracking-tight">Your bag is empty</h1>
        <p className="mt-2 text-sm text-text-muted">Add products before heading to checkout.</p>
        <Link href="/store" className="mt-5 inline-block bg-foreground px-6 py-3 text-xs font-bold uppercase tracking-wider text-background">
          Go to Store
        </Link>
      </div>
    );
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = await storeApi.checkout({
        items: items.map((item) => ({ variantId: item.variantId, size: item.size, quantity: item.quantity })),
        address,
        couponCode: appliedCoupon || undefined,
        paymentMethod,
      });

      let paid = result.order.paymentStatus === "paid";
      const intent = result.paymentIntent;
      if (paymentMethod === "razorpay" && intent?.keyId && intent.providerOrderId) {
        const Razorpay = await loadRazorpay();
        if (Razorpay) {
          await new Promise<void>((resolve) => {
            const instance = new Razorpay({
              key: intent.keyId,
              amount: Math.round(intent.amount * 100),
              currency: intent.currency,
              name: settings?.storeName ?? "Stride Style",
              description: `Order ${result.order.orderNumber}`,
              order_id: intent.providerOrderId,
              prefill: {
                name: address.fullName,
                email: session?.user.email ?? "",
                contact: address.phone,
              },
              theme: { color: "#111118" },
              handler: async (response: {
                razorpay_order_id: string;
                razorpay_payment_id: string;
                razorpay_signature: string;
              }) => {
                try {
                  await storeApi.verifyRazorpay({
                    orderId: result.order.id,
                    razorpay_order_id: response.razorpay_order_id,
                    razorpay_payment_id: response.razorpay_payment_id,
                    razorpay_signature: response.razorpay_signature,
                  });
                  paid = true;
                } catch {
                  // Webhook will still reconcile the payment.
                }
                resolve();
              },
              modal: { ondismiss: () => resolve() },
            });
            instance.open();
          });
        }
      }

      clear();
      setSuccess({ order: result.order, items: result.items, paid });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!hasHydrated) {
    return (
      <div className="mx-auto w-full max-w-[1200px] px-4 pb-32 pt-24 sm:px-6 md:pt-28 lg:px-12">
        <div className="h-64 animate-pulse bg-surface-muted" />
      </div>
    );
  }

  if (!session) {
    return <AuthPanel next="/checkout" />;
  }

  if (!session.user.isVerified) {
    return <VerifyEmailPanel />;
  }

  const paymentOptions: Array<{ value: "cod" | "razorpay" | "stripe"; label: string; hint: string }> = [];
  if (settings?.enableCOD ?? true) {
    paymentOptions.push({ value: "cod", label: "Cash on Delivery", hint: "Pay when your order arrives." });
  }
  if (settings ? settings.enableUPI || settings.enableCard || settings.enableNetBanking : true) {
    paymentOptions.push({ value: "razorpay", label: "Razorpay", hint: "UPI, cards and netbanking." });
  }
  paymentOptions.push({ value: "stripe", label: "Stripe", hint: "International cards and wallets." });

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 pb-32 pt-20 sm:px-6 md:pt-28 lg:px-12">
      <Link href="/cart" className="mb-5 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-text-muted hover:text-foreground">
        <ChevronLeft className="h-3.5 w-3.5" /> Back to bag
      </Link>
      <div className="mb-6 border-b border-border pb-5">
        <p className="mb-2 text-xs font-bold uppercase tracking-widest text-text-muted">Secure checkout</p>
        <h1 className="text-2xl font-black uppercase tracking-tight text-foreground sm:text-3xl lg:text-4xl">Checkout</h1>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {/* Address */}
          <section className="space-y-4 border border-border bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black uppercase tracking-wider text-foreground">Shipping Address</h2>
              {!session && (
                <Link href="/account" className="text-xs font-semibold text-indigo-600 hover:underline">Sign in to use saved addresses</Link>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input id="fullName" label="Full Name" required value={address.fullName} onChange={(e) => updateField("fullName", e.target.value)} placeholder="Rakesh Kumar" />
              <Input id="phone" label="Phone" required value={address.phone} onChange={(e) => updateField("phone", e.target.value)} placeholder="9876543210" inputMode="tel" />
            </div>
            <Input id="addressLine1" label="Address Line 1" required value={address.addressLine1} onChange={(e) => updateField("addressLine1", e.target.value)} placeholder="House / Flat, Street" />
            <Input id="addressLine2" label="Address Line 2 (optional)" value={address.addressLine2 ?? ""} onChange={(e) => updateField("addressLine2", e.target.value)} placeholder="Landmark, Area" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input id="city" label="City" required value={address.city} onChange={(e) => updateField("city", e.target.value)} placeholder="Mumbai" />
              <Input id="state" label="State" required value={address.state} onChange={(e) => updateField("state", e.target.value)} placeholder="Maharashtra" />
              <Input id="pincode" label="Pincode" required value={address.pincode} onChange={(e) => updateField("pincode", e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="400001" inputMode="numeric" />
            </div>
            <Select
              id="addressType"
              label="Address Type"
              value={address.type}
              onChange={(e) => updateField("type", e.target.value)}
              options={[
                { value: "home", label: "Home" },
                { value: "work", label: "Work" },
                { value: "other", label: "Other" },
              ]}
            />
          </section>

          {/* Payment */}
          <section className="space-y-3 border border-border bg-white p-5">
            <h2 className="text-sm font-black uppercase tracking-wider text-foreground">Payment Method</h2>
            <div className="space-y-2">
              {paymentOptions.map((option) => (
                <label
                  key={option.value}
                  className={`flex cursor-pointer items-start gap-3 border p-3.5 transition-colors ${
                    paymentMethod === option.value ? "border-foreground bg-surface-muted" : "border-border hover:border-border-strong"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value={option.value}
                    checked={paymentMethod === option.value}
                    onChange={() => setPaymentMethod(option.value)}
                    className="mt-0.5 accent-foreground"
                  />
                  <span>
                    <span className="block text-xs font-bold uppercase tracking-wider text-foreground">{option.label}</span>
                    <span className="block text-[11px] text-text-muted">{option.hint}</span>
                  </span>
                </label>
              ))}
            </div>
            <p className="flex items-center gap-1.5 text-[11px] text-text-muted">
              <ShieldCheck className="h-3.5 w-3.5" /> Payments are encrypted and verified server-side.
            </p>
          </section>
        </div>

        {/* Summary */}
        <aside className="space-y-4 border border-border bg-surface-muted p-5 lg:sticky lg:top-24">
          <h2 className="text-sm font-black uppercase tracking-wider text-foreground">Order Summary</h2>
          <div className="max-h-56 space-y-3 overflow-y-auto pr-1">
            {items.map((item) => (
              <div key={`${item.variantId}-${item.size}`} className="flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-bold text-foreground">{item.productName}</p>
                  <p className="text-text-muted">{item.colorName} · {item.size} × {item.quantity}</p>
                </div>
                <span className="shrink-0 font-bold text-foreground">{formatINR(item.price * item.quantity)}</span>
              </div>
            ))}
          </div>

          <div className="flex gap-2 border-t border-border pt-3">
            <input
              value={coupon}
              onChange={(event) => setCoupon(event.target.value.toUpperCase())}
              placeholder="Coupon code"
              className="w-full border border-border bg-white px-3 py-2.5 text-xs font-bold uppercase tracking-wider text-foreground focus:border-foreground focus:outline-none"
            />
            <Button type="button" size="sm" variant="outline" onClick={() => void loadQuote(coupon)}>Apply</Button>
          </div>
          {couponMessage && (
            <p className={`text-xs ${appliedCoupon ? "font-semibold text-emerald-700" : "text-red-600"}`}>{couponMessage}</p>
          )}

          <div className="space-y-2 border-t border-border pt-3 text-xs">
            <div className="flex justify-between">
              <span className="text-text-muted">Subtotal</span>
              <span className="font-bold">{formatINR(quote?.subtotal ?? 0)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-muted">Discount</span>
              <span className="font-bold text-emerald-700">−{formatINR(quote?.discountAmount ?? 0)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-muted">Delivery</span>
              <span className="font-bold">{quote ? (quote.deliveryFee === 0 ? "Free" : formatINR(quote.deliveryFee)) : "—"}</span>
            </div>
            {settings && quote && quote.deliveryFee > 0 && (
              <p className="text-[11px] text-text-muted">
                Add {formatINR(Math.max(0, settings.freeDeliveryThreshold - quote.subtotal))} more for free delivery.
              </p>
            )}
            <div className="flex justify-between border-t border-border pt-2 text-sm">
              <span className="font-bold uppercase tracking-wider">Total</span>
              <span className="font-black">{formatINR(quote?.totalAmount ?? 0)}</span>
            </div>
          </div>

          {error && <p className="border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</p>}

          <Button type="submit" size="lg" className="w-full" isLoading={submitting}>
            {paymentMethod === "cod" ? "Place Order" : "Pay & Place Order"}
          </Button>
          <p className="text-center text-[11px] text-text-muted">
            By placing this order you agree to Stride Style terms and returns policy.
          </p>
        </aside>
      </form>
    </div>
  );
}
