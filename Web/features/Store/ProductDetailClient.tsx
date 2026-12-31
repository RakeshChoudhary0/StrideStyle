"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Check, RefreshCw, ShieldCheck, ShoppingBag, Truck } from "lucide-react";
import { storeApi } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { useCartStore } from "@/store/cart";
import { useUIStore } from "@/store/ui";
import type { StoreProductDetail } from "@/types";
import ProductCard from "@/components/store/ProductCard";
import { ColorSelector, SizeSelector } from "@/components/store/VariantSelector";
import { Skeleton } from "@/components/ui/Skeleton";
import { Button } from "@/components/ui/Button";

export default function ProductDetailClient() {
  const params = useParams<{ slug: string }>();
  const slug = decodeURIComponent(Array.isArray(params.slug) ? params.slug[0] : params.slug ?? "");
  const addItem = useCartStore((state) => state.addItem);
  const setCartOpen = useUIStore((state) => state.setCartOpen);

  const [detail, setDetail] = useState<StoreProductDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedSize, setSelectedSize] = useState("");
  const [added, setAdded] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await storeApi.getProduct(slug);
      setDetail(data);
      setSelectedImage(0);
      const firstInStock = data.product.stock.find((entry) => entry.stock > 0)?.size;
      setSelectedSize(firstInStock ?? data.product.sizes[0] ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load this product.");
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  const product = detail?.product;
  const images = useMemo(() => Array.from(new Set((product?.images ?? []).filter(Boolean))), [product]);

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-[1440px] px-4 pb-28 pt-20 sm:px-6 md:pt-28 lg:px-12">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6">
            <Skeleton className="aspect-[4/5] w-full max-w-md" />
          </div>
          <div className="space-y-4 lg:col-span-6">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-10 w-3/4" />
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product || !detail) {
    return (
      <div className="mx-auto max-w-xl px-4 py-32 text-center">
        <h1 className="text-2xl font-black uppercase tracking-tight">Product unavailable</h1>
        <p className="mt-2 text-sm text-text-muted">{error ?? "This product could not be found."}</p>
        <div className="mt-5 flex justify-center gap-3">
          <Button variant="outline" onClick={() => void load()}><RefreshCw className="h-3.5 w-3.5" /> Retry</Button>
          <Link href="/store" className="border border-foreground bg-foreground px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white">
            Back to Store
          </Link>
        </div>
      </div>
    );
  }

  const availableStock = product.stock.find((entry) => entry.size === selectedSize)?.stock ?? 0;
  const totalStock = product.stock.reduce((sum, entry) => sum + entry.stock, 0);
  const hasDiscount = product.discount > 0 && product.salePrice < product.basePrice;
  const displayPrice = product.salePrice || product.basePrice;
  const savings = hasDiscount ? product.basePrice - product.salePrice : 0;
  const heroImage = images[selectedImage] ?? images[0] ?? "";
  const brandName = product.brand === "MunkAndMurphy" ? "Munk & Murphy" : "CheatXCode";
  const brandHref = product.brand === "MunkAndMurphy" ? "/brands/munkandmurphy" : "/brands/cheatxcode";

  const handleAddToBag = () => {
    if (availableStock <= 0 || !selectedSize) return;
    addItem({
      variantId: product._id,
      productId: product.productId,
      slug: product.slug,
      sku: product.sku,
      productName: product.productName,
      colorName: product.colorName,
      color: product.color,
      size: selectedSize,
      price: displayPrice,
      image: heroImage,
    });
    setAdded(true);
    setCartOpen(true);
    window.setTimeout(() => setAdded(false), 1600);
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 pb-32 pt-20 sm:px-6 md:pb-16 md:pt-28 lg:px-12">
      <nav aria-label="Breadcrumb" className="mb-6 flex items-center justify-between gap-4 border-b border-border pb-5">
        <Link href={`/store?category=${product.categorySlug}`} className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-secondary hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> {product.categorySlug.replace(/-/g, " ")}
        </Link>
        <div className="hidden items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted sm:flex">
          <Link href="/store" className="hover:text-foreground">Store</Link>
          <span>/</span>
          <Link href={brandHref} className="hover:text-foreground">{brandName}</Link>
          <span>/</span>
          <span className="text-foreground">{product.colorName}</span>
        </div>
      </nav>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
        {/* Gallery */}
        <div className="space-y-3 lg:col-span-6">
          <div className="flex flex-col items-start gap-3 sm:flex-row">
            <div className="relative aspect-[4/5] w-full overflow-hidden border border-border bg-surface-muted sm:max-w-[380px]">
              <div className="absolute left-3 top-3 z-10 flex items-center gap-1.5">
                {product.isFeatured && (
                  <span className="border border-border bg-surface px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-foreground">Featured</span>
                )}
                {hasDiscount && (
                  <span className="bg-foreground px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-white">-{product.discount}%</span>
                )}
              </div>
              {heroImage && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={heroImage} alt={`${product.productName} - ${product.colorName}`} className="h-full w-full object-cover object-center" />
              )}
            </div>
            {images.length > 0 && (
              <div className="flex w-full gap-2.5 overflow-x-auto pb-1 sm:w-20 sm:flex-col sm:overflow-visible sm:pb-0">
                {images.map((image, index) => (
                  <button
                    key={`${image}-${index}`}
                    type="button"
                    onClick={() => setSelectedImage(index)}
                    aria-label={`View image ${index + 1}`}
                    className={`relative aspect-[4/5] w-20 shrink-0 overflow-hidden border bg-surface-muted transition-all sm:w-full ${
                      selectedImage === index ? "border-foreground ring-1 ring-zinc-950" : "border-border opacity-75 hover:opacity-100"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={image} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Details */}
        <div className="space-y-6 lg:sticky lg:top-28 lg:col-span-6">
          <div className="space-y-2.5 border-b border-border pb-5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
              <Link href={brandHref} className="text-foreground hover:underline">{brandName}</Link>
              <span>·</span>
              <span>{product.gender}</span>
              <span>·</span>
              <span>{product.type}</span>
              {product.style && (<><span>·</span><span>{product.style}</span></>)}
            </div>
            <h1 className="text-2xl font-black uppercase leading-tight tracking-tight text-foreground sm:text-3xl">
              {product.productName}
            </h1>
            <div className="flex flex-wrap items-baseline gap-2.5 pt-1">
              <span className="text-2xl font-black text-foreground">{formatINR(displayPrice)}</span>
              {hasDiscount && (
                <>
                  <span className="text-sm text-text-muted line-through">{formatINR(product.basePrice)}</span>
                  <span className="bg-surface-muted px-2 py-0.5 text-xs font-bold text-text-secondary">Save {formatINR(savings)}</span>
                </>
              )}
            </div>
            <p className="text-xs text-text-muted">Inclusive of all taxes · SKU {product.sku}</p>
          </div>

          {(product.description || detail.product.description) && (
            <p className="text-xs leading-relaxed text-text-secondary sm:text-sm">{product.description}</p>
          )}

          <ColorSelector product={product} siblings={detail.siblings} />
          <SizeSelector product={product} selectedSize={selectedSize} onSelect={setSelectedSize} />

          <button
            type="button"
            disabled={availableStock <= 0}
            onClick={handleAddToBag}
            className="flex w-full cursor-pointer items-center justify-center gap-2 bg-foreground px-6 py-4 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:bg-border"
          >
            {added ? (
              <><Check className="h-4 w-4" /> Added ({selectedSize})</>
            ) : (
              <><ShoppingBag className="h-4 w-4" /> {availableStock > 0 ? `Add to Bag — ${formatINR(displayPrice)}` : "Out of Stock"}</>
            )}
          </button>

          <div className="grid grid-cols-1 gap-2 text-xs text-text-secondary sm:grid-cols-3">
            <div className="flex items-center gap-2.5 border border-border bg-surface-muted p-3">
              <Truck className="h-4 w-4 shrink-0 text-foreground" />
              <span className="font-semibold leading-snug">{product.isFreeDelivery ? "Free delivery across India" : "Standard shipping at checkout"}</span>
            </div>
            <div className="flex items-center gap-2.5 border border-border bg-surface-muted p-3">
              <RefreshCw className="h-4 w-4 shrink-0 text-foreground" />
              <span className="font-semibold leading-snug">Easy 7-day size exchange</span>
            </div>
            <div className="flex items-center gap-2.5 border border-border bg-surface-muted p-3">
              <ShieldCheck className="h-4 w-4 shrink-0 text-foreground" />
              <span className="font-semibold leading-snug">Verified Stride Style quality</span>
            </div>
          </div>
          {totalStock <= 10 && totalStock > 0 && (
            <p className="text-xs font-bold uppercase tracking-wider text-amber-600">Only {totalStock} left in stock</p>
          )}
        </div>
      </div>

      {detail.related.length > 0 && (
        <section className="mt-14 space-y-6 border-t border-border pt-10">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="mb-1.5 text-xs font-bold uppercase tracking-widest text-text-muted">Complete the look</p>
              <h2 className="text-lg font-black uppercase tracking-tight text-foreground md:text-2xl lg:text-3xl">More From Stride Style</h2>
            </div>
            <Link href="/store" className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground hover:text-text-muted">
              View All <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-x-3.5 gap-y-8 sm:grid-cols-3 md:gap-x-6 lg:grid-cols-4">
            {detail.related.map((item) => (
              <ProductCard key={item._id} product={item} />
            ))}
          </div>
        </section>
      )}

      {/* Sticky mobile add-to-bag bar */}
      <div className="fixed inset-x-0 bottom-16 z-30 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-foreground">{product.colorName} · Size {selectedSize}</p>
            <p className="text-sm font-black text-foreground">{formatINR(displayPrice)}</p>
          </div>
          <button
            type="button"
            disabled={availableStock <= 0}
            onClick={handleAddToBag}
            className="inline-flex shrink-0 cursor-pointer items-center gap-2 bg-foreground px-5 py-3 text-xs font-bold uppercase tracking-wider text-white disabled:cursor-not-allowed disabled:bg-border"
          >
            <ShoppingBag className="h-4 w-4" />
            {added ? "Added" : availableStock > 0 ? "Add to Bag" : "Sold Out"}
          </button>
        </div>
      </div>
    </div>
  );
}
