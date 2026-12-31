"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { cartItemKey, useCartStore } from "@/store/cart";
import { storeApi } from "@/lib/api";
import { formatINR } from "@/lib/format";
import type { QuoteResult } from "@/types";
import { Button } from "@/components/ui/Button";

export default function CartPage() {
  const items = useCartStore((state) => state.items);
  const updateQuantity = useCartStore((state) => state.updateQuantity);
  const removeItem = useCartStore((state) => state.removeItem);

  const [coupon, setCoupon] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [quote, setQuote] = useState<QuoteResult | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoting, setQuoting] = useState(false);

  const loadQuote = useCallback(
    async (couponCode?: string) => {
      if (items.length === 0) {
        setQuote(null);
        return;
      }
      setQuoting(true);
      setQuoteError(null);
      try {
        const result = await storeApi.quote({
          items: items.map((item) => ({ variantId: item.variantId, size: item.size, quantity: item.quantity })),
          couponCode: couponCode || undefined,
        });
        setQuote(result);
        if (result.coupon && !result.coupon.applied) {
          setQuoteError(result.coupon.message ?? "Coupon could not be applied.");
          setAppliedCoupon("");
        } else if (result.coupon?.applied) {
          setAppliedCoupon(result.coupon.code);
        }
      } catch (err) {
        setQuoteError(err instanceof Error ? err.message : "Could not update your bag.");
      } finally {
        setQuoting(false);
      }
    },
    [items],
  );

  useEffect(() => {
    void loadQuote(appliedCoupon);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  const subtotal = quote?.subtotal ?? items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  if (items.length === 0) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col items-center px-4 pb-28 pt-32 text-center">
        <ShoppingBag className="mb-4 h-12 w-12 text-text-muted" />
        <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">Your bag is empty</h1>
        <p className="mt-2 text-sm text-text-muted">Add a few pieces from Munk & Murphy or CheatXCode to get started.</p>
        <Link href="/store" className="mt-6 inline-flex items-center gap-2 bg-foreground px-6 py-3 text-xs font-bold uppercase tracking-wider text-background hover:opacity-90">
          Start Shopping <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 pb-32 pt-20 sm:px-6 md:pt-28 lg:px-12">
      <div className="mb-6 border-b border-border pb-5">
        <p className="mb-2 text-xs font-bold uppercase tracking-widest text-text-muted">Stride Style</p>
        <h1 className="text-2xl font-black uppercase tracking-tight text-foreground sm:text-3xl">Shopping Bag</h1>
      </div>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1fr_360px]">
        <div className="divide-y divide-border border border-border bg-white">
          {items.map((item) => {
            const key = cartItemKey(item);
            return (
              <div key={key} className="flex gap-4 p-4">
                <Link href={`/store/${item.slug}`} className="h-28 w-24 shrink-0 overflow-hidden border border-border bg-surface-muted">
                  {item.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.image} alt={item.productName} className="h-full w-full object-cover" />
                  ) : null}
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={`/store/${item.slug}`} className="block truncate text-sm font-bold uppercase tracking-wide text-foreground hover:text-text-secondary">
                        {item.productName}
                      </Link>
                      <p className="mt-1 text-[11px] font-medium uppercase tracking-wider text-text-muted">
                        {item.colorName} · Size {item.size} · {item.sku}
                      </p>
                    </div>
                    <button type="button" aria-label="Remove item" onClick={() => removeItem(key)} className="cursor-pointer text-text-muted hover:text-red-600">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-4 flex items-center justify-between">
                    <div className="inline-flex items-center border border-border">
                      <button type="button" aria-label="Decrease quantity" onClick={() => updateQuantity(key, item.quantity - 1)} className="cursor-pointer p-2 text-text-secondary hover:bg-surface-muted">
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-8 text-center text-xs font-bold">{item.quantity}</span>
                      <button type="button" aria-label="Increase quantity" onClick={() => updateQuantity(key, item.quantity + 1)} className="cursor-pointer p-2 text-text-secondary hover:bg-surface-muted">
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <span className="text-sm font-black text-foreground">{formatINR(item.price * item.quantity)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <aside className="space-y-4 border border-border bg-surface-muted p-5 lg:sticky lg:top-24">
          <h2 className="text-sm font-black uppercase tracking-wider text-foreground">Order Summary</h2>

          <div className="flex gap-2">
            <input
              value={coupon}
              onChange={(event) => setCoupon(event.target.value.toUpperCase())}
              placeholder="Coupon code"
              className="w-full border border-border bg-white px-3 py-2.5 text-xs font-bold uppercase tracking-wider text-foreground focus:border-foreground focus:outline-none"
            />
            <Button size="sm" variant="outline" isLoading={quoting} onClick={() => void loadQuote(coupon)}>Apply</Button>
          </div>
          {appliedCoupon && (
            <p className="text-xs font-semibold text-emerald-700">Coupon {appliedCoupon} applied{quote?.coupon ? ` (−${formatINR(quote.coupon.discount)})` : ""}.</p>
          )}
          {quoteError && <p className="text-xs text-red-600">{quoteError}</p>}

          <div className="space-y-2 border-t border-border pt-3 text-xs">
            <div className="flex justify-between">
              <span className="text-text-muted">Subtotal</span>
              <span className="font-bold text-foreground">{formatINR(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-muted">Discount</span>
              <span className="font-bold text-emerald-700">−{formatINR(quote?.discountAmount ?? 0)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-muted">Delivery</span>
              <span className="font-bold text-foreground">{quote ? (quote.deliveryFee === 0 ? "Free" : formatINR(quote.deliveryFee)) : "Calculated at checkout"}</span>
            </div>
            <div className="flex justify-between border-t border-border pt-2 text-sm">
              <span className="font-bold uppercase tracking-wider text-foreground">Total</span>
              <span className="font-black text-foreground">{formatINR(quote?.totalAmount ?? subtotal)}</span>
            </div>
          </div>

          <Link
            href={appliedCoupon ? `/checkout?coupon=${encodeURIComponent(appliedCoupon)}` : "/checkout"}
            className="flex w-full items-center justify-center gap-2 bg-foreground px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-background hover:opacity-90"
          >
            Proceed to Checkout <ArrowRight className="h-4 w-4" />
          </Link>
          <Link href="/store" className="block text-center text-xs font-semibold text-text-muted underline hover:text-foreground">
            Continue shopping
          </Link>
        </aside>
      </div>
    </div>
  );
}
