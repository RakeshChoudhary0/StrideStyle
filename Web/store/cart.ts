"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartItem } from "@/types";

export interface AddCartItemInput {
  variantId: string;
  productId: string;
  slug: string;
  sku: string;
  productName: string;
  colorName: string;
  color: string;
  size: string;
  price: number;
  image: string;
  quantity?: number;
}

interface CartState {
  items: CartItem[];
  addItem: (input: AddCartItemInput) => void;
  updateQuantity: (key: string, quantity: number) => void;
  removeItem: (key: string) => void;
  clear: () => void;
  totalItems: () => number;
  subtotal: () => number;
}

export function cartItemKey(item: Pick<CartItem, "variantId" | "size">): string {
  return `${item.variantId}:${item.size}`;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      addItem: (input) =>
        set((state) => {
          const quantity = Math.max(1, input.quantity ?? 1);
          const key = `${input.variantId}:${input.size}`;
          const existing = state.items.find((item) => cartItemKey(item) === key);
          if (existing) {
            return {
              items: state.items.map((item) =>
                cartItemKey(item) === key
                  ? { ...item, quantity: Math.min(20, item.quantity + quantity) }
                  : item,
              ),
            };
          }
          const next: CartItem = {
            variantId: input.variantId,
            productId: input.productId,
            slug: input.slug,
            sku: input.sku,
            productName: input.productName,
            colorName: input.colorName,
            color: input.color,
            size: input.size,
            price: input.price,
            image: input.image,
            quantity,
          };
          return { items: [...state.items, next] };
        }),
      updateQuantity: (key, quantity) =>
        set((state) => ({
          items:
            quantity <= 0
              ? state.items.filter((item) => cartItemKey(item) !== key)
              : state.items.map((item) =>
                  cartItemKey(item) === key
                    ? { ...item, quantity: Math.min(20, Math.floor(quantity)) }
                    : item,
                ),
        })),
      removeItem: (key) =>
        set((state) => ({ items: state.items.filter((item) => cartItemKey(item) !== key) })),
      clear: () => set({ items: [] }),
      totalItems: () => get().items.reduce((sum, item) => sum + item.quantity, 0),
      subtotal: () => get().items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    }),
    { name: "stridestyle_cart" },
  ),
);
