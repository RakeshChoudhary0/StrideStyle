"use client";

import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useCartStore, cartItemKey } from "@/store/cart";
import { useUIStore } from "@/store/ui";
import { formatINR } from "@/lib/format";

export default function CartDrawer() {
  const { cartOpen, setCartOpen } = useUIStore();
  const items = useCartStore((state) => state.items);
  const updateQuantity = useCartStore((state) => state.updateQuantity);
  const removeItem = useCartStore((state) => state.removeItem);
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
      className={`fixed inset-0 z-50 transition-opacity duration-300 ${
        cartOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      <button
        type="button"
        aria-label="Close cart"
        onClick={() => setCartOpen(false)}
        className="fixed inset-0 h-full w-full cursor-default bg-black/40 backdrop-blur-[2px]"
      />
      <aside
        className={`fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col border-l border-zinc-200 bg-white shadow-2xl transition-transform duration-300 ease-out ${
          cartOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-zinc-200 px-5">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-black uppercase tracking-wider text-zinc-950">Your Bag</h2>
            <span className="text-xs font-semibold text-zinc-500">({totalItems})</span>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Close cart"
            className="cursor-pointer rounded-full p-2 text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <ShoppingBag className="mb-3 h-10 w-10 text-zinc-400" />
              <p className="text-sm font-semibold text-zinc-950">Your bag is empty</p>
              <p className="mb-5 mt-1 text-xs text-zinc-500">
                Explore Munk & Murphy tees and CheatXCode trousers.
              </p>
              <Link
                href="/store"
                onClick={() => setCartOpen(false)}
                className="rounded-full bg-zinc-950 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white"
              >
                Start Shopping
              </Link>
            </div>
          ) : (
            items.map((item) => {
              const key = cartItemKey(item);
              return (
                <div key={key} className="flex gap-3 border-b border-zinc-100 pb-4">
                  <Link href={`/store/${item.slug}`} onClick={() => setCartOpen(false)} className="h-24 w-20 shrink-0 overflow-hidden border border-zinc-200 bg-zinc-100">
                    {item.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.image} alt={item.productName} className="h-full w-full object-cover" />
                    ) : null}
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate text-xs font-bold uppercase tracking-wide text-zinc-950">{item.productName}</p>
                      <button
                        type="button"
                        aria-label="Remove item"
                        onClick={() => removeItem(key)}
                        className="cursor-pointer text-zinc-400 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-0.5 text-[11px] uppercase tracking-wider text-zinc-500">
                      {item.colorName} · Size {item.size}
                    </p>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center border border-zinc-200">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() => updateQuantity(key, item.quantity - 1)}
                          className="cursor-pointer p-1.5 text-zinc-700 hover:bg-zinc-100"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="min-w-7 text-center text-xs font-bold">{item.quantity}</span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          onClick={() => updateQuantity(key, item.quantity + 1)}
                          className="cursor-pointer p-1.5 text-zinc-700 hover:bg-zinc-100"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="text-xs font-black text-zinc-950">{formatINR(item.price * item.quantity)}</span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {items.length > 0 && (
          <div className="space-y-3 border-t border-zinc-200 px-5 py-4">
            <div className="flex items-center justify-between text-sm">
              <span className="font-bold uppercase tracking-wider text-zinc-500">Subtotal</span>
              <span className="font-black text-zinc-950">{formatINR(subtotal)}</span>
            </div>
            <p className="text-[11px] text-zinc-500">Delivery and coupons are calculated at checkout.</p>
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/cart"
                onClick={() => setCartOpen(false)}
                className="flex items-center justify-center border border-zinc-300 px-4 py-3 text-xs font-bold uppercase tracking-wider text-zinc-950 hover:border-zinc-950"
              >
                View Bag
              </Link>
              <Link
                href="/checkout"
                onClick={() => setCartOpen(false)}
                className="flex items-center justify-center bg-zinc-950 px-4 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-zinc-800"
              >
                Checkout
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
