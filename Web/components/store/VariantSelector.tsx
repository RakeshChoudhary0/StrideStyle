"use client";

import Link from "next/link";
import type { StoreProduct } from "@/types";

export function ColorSelector({ product, siblings }: { product: StoreProduct; siblings: StoreProduct[] }) {
  const colors =
    siblings.length > 0
      ? siblings.map((item) => ({
          colorName: item.colorName,
          hex: item.color,
          slug: item.slug,
          price: item.salePrice || item.basePrice,
          current: item.slug === product.slug,
        }))
      : product.totalColors.map((color) => ({
          colorName: color.colorName,
          hex: color.hex,
          slug: color.productSlug,
          price: null as number | null,
          current: color.productSlug === product.slug,
        }));

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold uppercase tracking-wider text-zinc-500">Color</span>
        <span className="font-bold text-zinc-950">{product.colorName}</span>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {colors.map((color) => (
          <Link
            key={color.slug}
            href={`/store/${color.slug}`}
            className={`flex items-center justify-between gap-2 border px-3 py-2.5 text-left transition-colors sm:flex-col sm:items-start ${
              color.current
                ? "border-zinc-950 bg-zinc-950 text-white"
                : "border-zinc-200 bg-white text-zinc-800 hover:border-zinc-950"
            }`}
          >
            <span className="inline-flex min-w-0 items-center gap-2">
              <span
                style={{ backgroundColor: color.hex }}
                className={`h-3.5 w-3.5 shrink-0 border ${color.current ? "border-white/70" : "border-zinc-300"}`}
              />
              <span className="truncate text-xs font-bold uppercase tracking-wider">{color.colorName}</span>
            </span>
            {color.price !== null && (
              <span className={`text-xs font-extrabold ${color.current ? "text-zinc-200" : "text-zinc-500"}`}>
                ₹{color.price.toLocaleString("en-IN")}
              </span>
            )}
          </Link>
        ))}
      </div>
    </div>
  );
}

export function SizeSelector({
  product,
  selectedSize,
  onSelect,
}: {
  product: StoreProduct;
  selectedSize: string;
  onSelect: (size: string) => void;
}) {
  const sizes = product.sizes.length > 0 ? product.sizes : product.stock.map((entry) => entry.size);
  const selectedStock = product.stock.find((entry) => entry.size === selectedSize)?.stock ?? 0;
  const totalStock = product.stock.reduce((sum, entry) => sum + entry.stock, 0);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold uppercase tracking-wider text-zinc-500">Select Size</span>
        <span className="font-semibold text-zinc-600">
          {selectedStock > 0 ? `${selectedStock} in stock (${totalStock} total)` : "Out of stock"}
        </span>
      </div>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
        {sizes.map((size) => {
          const stock = product.stock.find((entry) => entry.size === size)?.stock ?? 0;
          const disabled = stock <= 0;
          const selected = selectedSize === size;
          return (
            <button
              key={size}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(size)}
              aria-pressed={selected}
              className={`py-3 text-xs font-bold uppercase tracking-wider border transition-colors ${
                disabled
                  ? "cursor-not-allowed border-zinc-100 bg-zinc-50 text-zinc-300 line-through"
                  : selected
                    ? "cursor-pointer border-zinc-950 bg-zinc-950 text-white"
                    : "cursor-pointer border-zinc-200 bg-white text-zinc-950 hover:border-zinc-950"
              }`}
            >
              {size}
            </button>
          );
        })}
      </div>
    </div>
  );
}
