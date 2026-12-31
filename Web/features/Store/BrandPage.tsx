"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import { storeApi } from "@/lib/api";
import type { Brand, BrandExperience, StoreProduct } from "@/types";
import ProductCard from "@/components/store/ProductCard";
import { ProductGridSkeleton } from "@/components/ui/Skeleton";
import { Button } from "@/components/ui/Button";

export default function BrandPage({ brandKey }: { brandKey: Brand }) {
  const [brand, setBrand] = useState<BrandExperience | null>(null);
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await storeApi.getBrand(brandKey);
      setBrand(data.brand);
      setProducts(data.products);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load this brand.");
    } finally {
      setLoading(false);
    }
  }, [brandKey]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="w-full pb-28 pt-14 md:pb-16 md:pt-20">
      {/* Brand hero */}
      <section className="relative overflow-hidden border-b border-zinc-200 bg-zinc-950 text-white">
        {brand?.heroImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={brand.heroImage} alt={brand.name} className="absolute inset-0 h-full w-full object-cover opacity-35" />
        )}
        <div className="relative mx-auto flex w-full max-w-[1440px] flex-col gap-5 px-4 py-12 sm:px-6 lg:px-12 lg:py-20">
          <div className="flex flex-wrap items-center gap-2">
            {(brand?.focus ?? []).map((focus) => (
              <span key={focus} className="border border-white/25 bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.18em] backdrop-blur">
                {focus}
              </span>
            ))}
          </div>
          <h1 className="max-w-3xl text-3xl font-black uppercase leading-[0.95] tracking-tight sm:text-5xl lg:text-6xl">
            {brand?.name ?? (brandKey === "MunkAndMurphy" ? "Munk & Murphy" : "CheatXCode")}
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-white/75 sm:text-base">
            {brand?.tagline ?? ""}
          </p>
          <p className="max-w-2xl text-xs leading-relaxed text-white/60 sm:text-sm">
            {brand?.description ?? ""}
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link href={`/store?brand=${brandKey}`} className="inline-flex items-center gap-2 bg-white px-6 py-3 text-xs font-bold uppercase tracking-[0.18em] text-zinc-950 hover:bg-zinc-200">
              Shop All {brand?.name} <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <Link href="/store" className="inline-flex items-center gap-2 border border-white/30 px-6 py-3 text-xs font-bold uppercase tracking-[0.18em] text-white hover:bg-white/10">
              Browse Full Store
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 lg:px-12 lg:py-12">
        <div className="mb-6 flex items-end justify-between border-b border-zinc-200 pb-4">
          <div>
            <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-400">The collection</span>
            <h2 className="text-xl font-black uppercase tracking-wide text-zinc-950 sm:text-2xl">
              {brandKey === "MunkAndMurphy" ? "T-Shirts & Graphic Drops" : "Trousers, Cargos & Trackpants"}
            </h2>
          </div>
          <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
            {loading ? "Loading..." : `${products.length} ${products.length === 1 ? "Item" : "Items"}`}
          </span>
        </div>

        {error ? (
          <div className="border border-red-200 bg-red-50 p-6 text-sm text-red-700">
            <p>{error}</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>
              <RefreshCw className="h-3.5 w-3.5" /> Retry
            </Button>
          </div>
        ) : loading ? (
          <ProductGridSkeleton count={8} />
        ) : products.length === 0 ? (
          <div className="border border-zinc-200 bg-zinc-50 p-10 text-center text-sm text-zinc-500">
            No products for this brand yet. Add products from the admin dashboard.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-3.5 gap-y-8 sm:grid-cols-3 md:gap-x-6 md:gap-y-10 lg:grid-cols-4">
            {products.map((product, index) => (
              <ProductCard key={product._id} product={product} priority={index < 6} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
