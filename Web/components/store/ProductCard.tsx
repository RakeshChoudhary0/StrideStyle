"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import type { StoreProduct } from "@/types";
import { formatINR } from "@/lib/format";

export default function ProductCard({
  product,
  priority = false,
  showSwatches = true,
}: {
  product: StoreProduct;
  priority?: boolean;
  showSwatches?: boolean;
}) {
  const primary = product.images[0] ?? "";
  const secondary = product.images[1] ?? "";
  const hasDiscount = product.discount > 0 && product.salePrice < product.basePrice;
  const price = product.salePrice || product.basePrice;

  return (
    <article className="group w-full select-none">
      <Link
        href={`/store/${product.slug}`}
        className="block"
        aria-label={`View ${product.productName} in ${product.colorName}`}
      >
        <div className="relative aspect-[4/5] w-full overflow-hidden bg-surface-muted">
          {primary ? (
            <>
              <Image
                src={primary}
                alt={`${product.productName} - ${product.colorName}`}
                fill
                priority={priority}
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                className="object-cover object-center transition-opacity duration-500 group-hover:opacity-0"
              />
              {secondary ? (
                <Image
                  src={secondary}
                  alt=""
                  fill
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                  className="object-cover object-center opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                />
              ) : null}
            </>
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[10px] font-semibold uppercase tracking-widest text-text-muted">
              No image
            </div>
          )}
          <div className="absolute left-3 top-3 z-10 flex items-center gap-1.5">
            {hasDiscount ? (
              <span className="bg-foreground px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-background">
                -{product.discount}%
              </span>
            ) : product.isFeatured ? (
              <span className="bg-surface/90 px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-foreground backdrop-blur">
                Featured
              </span>
            ) : null}
          </div>
          <div className="absolute right-3 top-3 z-10 flex h-8 w-8 translate-y-1 items-center justify-center bg-surface/90 text-foreground opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
            <ArrowUpRight className="h-3.5 w-3.5" />
          </div>
        </div>
      </Link>

      <div className="mt-3 space-y-1.5">
        <Link href={`/store/${product.slug}`} className="flex items-baseline justify-between gap-3">
          <h3 className="truncate text-xs font-semibold uppercase tracking-wide text-foreground transition-colors group-hover:text-text-secondary md:text-[13px]">
            {product.productName}
          </h3>
          <div className="flex shrink-0 items-baseline gap-1.5">
            <span className="text-xs font-semibold text-foreground md:text-[13px]">{formatINR(price)}</span>
            {hasDiscount && (
              <span className="text-[11px] font-medium text-text-muted line-through">{formatINR(product.basePrice)}</span>
            )}
          </div>
        </Link>
        <p className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
          {product.colorName} · {product.brand === "MunkAndMurphy" ? "Munk & Murphy" : "CheatXCode"}
        </p>
        {showSwatches && product.totalColors.length > 0 && (
          <div className="flex items-center gap-1.5 pt-0.5">
            {product.totalColors.slice(0, 6).map((color) => (
              <Link
                key={color.productSlug}
                href={`/store/${color.productSlug}`}
                title={color.colorName}
                aria-label={`View ${color.colorName}`}
                style={{ backgroundColor: color.hex }}
                className={`h-3 w-3 border border-border transition-transform hover:scale-110 ${
                  color.productSlug === product.slug ? "ring-1 ring-foreground ring-offset-1" : ""
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </article>
  );
}