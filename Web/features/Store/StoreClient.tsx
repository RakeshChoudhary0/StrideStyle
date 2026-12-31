"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { storeApi } from "@/lib/api";
import type { Category, StoreProduct } from "@/types";
import ProductCard from "@/components/store/ProductCard";
import { ProductGridSkeleton } from "@/components/ui/Skeleton";
import { Button } from "@/components/ui/Button";

const GENDER_OPTIONS = [
  { label: "Mens", value: "mens" },
  { label: "Womens", value: "womens" },
  { label: "Unisex", value: "unisex" },
];

const PRICE_PRESETS = [
  { label: "All", min: "", max: "" },
  { label: "Under ₹999", min: "", max: "999" },
  { label: "₹1,000–₹1,499", min: "1000", max: "1499" },
  { label: "₹1,500+", min: "1500", max: "" },
];

export default function StoreClient() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const categoryParam = searchParams.get("category") ?? "";
  const genderParam = searchParams.get("gender") ?? "";
  const brandParam = searchParams.get("brand") ?? "";
  const minPriceParam = searchParams.get("minPrice") ?? "";
  const maxPriceParam = searchParams.get("maxPrice") ?? "";
  const sortParam = searchParams.get("sort") ?? "featured";
  const searchParam = searchParams.get("search") ?? "";

  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [search, setSearch] = useState(searchParam);

  const selectedCategories = useMemo(
    () => categoryParam.split(",").map((value) => value.trim().toLowerCase()).filter(Boolean),
    [categoryParam],
  );
  const selectedGenders = useMemo(
    () => genderParam.split(",").map((value) => value.trim().toLowerCase()).filter(Boolean),
    [genderParam],
  );

  useEffect(() => {
    setSearch(searchParam);
  }, [searchParam]);

  useEffect(() => {
    storeApi.getCategories().then(setCategories).catch(() => setCategories([]));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await storeApi.getProducts({
        category: categoryParam || undefined,
        gender: genderParam || undefined,
        brand: (brandParam || undefined) as "MunkAndMurphy" | "CheatXCode" | undefined,
        minPrice: minPriceParam ? Number(minPriceParam) : undefined,
        maxPrice: maxPriceParam ? Number(maxPriceParam) : undefined,
        sort: sortParam as "featured" | "price-asc" | "price-desc" | "newest",
        search: searchParam || undefined,
        limit: 100,
      });
      setProducts(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load products.");
    } finally {
      setLoading(false);
    }
  }, [categoryParam, genderParam, brandParam, minPriceParam, maxPriceParam, sortParam, searchParam]);

  useEffect(() => {
    void load();
  }, [load]);

  const applyFilters = (next: {
    categories?: string[];
    genders?: string[];
    minPrice?: string;
    maxPrice?: string;
    sort?: string;
    search?: string;
    brand?: string;
  }) => {
    const params = new URLSearchParams();
    const cats = next.categories ?? selectedCategories;
    const genders = next.genders ?? selectedGenders;
    const min = next.minPrice ?? minPriceParam;
    const max = next.maxPrice ?? maxPriceParam;
    const sort = next.sort ?? sortParam;
    const term = next.search ?? search;
    const brand = next.brand ?? brandParam;
    if (cats.length) params.set("category", cats.join(","));
    if (genders.length) params.set("gender", genders.join(","));
    if (min) params.set("minPrice", min);
    if (max) params.set("maxPrice", max);
    if (sort && sort !== "featured") params.set("sort", sort);
    if (term.trim()) params.set("search", term.trim());
    if (brand) params.set("brand", brand);
    const query = params.toString();
    router.push(query ? `/store?${query}` : "/store", { scroll: false });
    setFiltersOpen(false);
  };

  const toggle = (list: string[], value: string) =>
    list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

  const clearFilters = () => {
    setSearch("");
    router.push("/store", { scroll: false });
    setFiltersOpen(false);
  };

  const activeFilterCount =
    selectedCategories.length + selectedGenders.length + (minPriceParam || maxPriceParam ? 1 : 0) + (searchParam ? 1 : 0);

  const filterPanel = (
    <div className="space-y-6">
      <div className="space-y-2.5">
        <span className="block text-xs font-bold uppercase tracking-wider text-text-muted">Search</span>
        <div className="flex gap-2">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") applyFilters({ search });
            }}
            placeholder="Search products..."
            className="w-full border border-border bg-surface px-3 py-2.5 text-xs text-foreground focus:border-foreground focus:outline-none"
          />
          <Button size="sm" onClick={() => applyFilters({ search })}>Go</Button>
        </div>
      </div>

      <div className="space-y-2.5">
        <span className="block text-xs font-bold uppercase tracking-wider text-text-muted">Brand</span>
        <div className="grid grid-cols-1 gap-1.5">
          {[
            { value: "", label: "All Brands" },
            { value: "MunkAndMurphy", label: "Munk & Murphy" },
            { value: "CheatXCode", label: "CheatXCode" },
          ].map((brand) => (
            <button
              key={brand.value || "all"}
              type="button"
              onClick={() => applyFilters({ brand: brand.value })}
              className={`border px-3 py-2.5 text-left text-xs font-bold uppercase tracking-wider transition-colors ${
                brandParam === brand.value ? "border-foreground bg-foreground text-white" : "border-border bg-surface text-foreground hover:border-foreground"
              }`}
            >
              {brand.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5">
        <span className="block text-xs font-bold uppercase tracking-wider text-text-muted">Category</span>
        <div className="divide-y divide-zinc-200 border border-border bg-surface">
          {categories.map((category) => {
            const checked = selectedCategories.includes(category.slug);
            return (
              <button
                key={category.id}
                type="button"
                onClick={() => applyFilters({ categories: toggle(selectedCategories, category.slug) })}
                className={`flex w-full items-center gap-2.5 px-3.5 py-3 text-left transition-colors ${
                  checked ? "bg-foreground text-white" : "bg-surface text-foreground hover:bg-surface-muted"
                }`}
              >
                <span className={`flex h-4 w-4 shrink-0 items-center justify-center border ${checked ? "border-white bg-surface text-foreground" : "border-border bg-surface"}`}>
                  {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                </span>
                <span className="truncate text-xs font-bold uppercase tracking-wider">{category.name}</span>
                <span className={`ml-auto text-[10px] ${checked ? "text-text-muted" : "text-text-muted"}`}>{category.productCount}</span>
              </button>
            );
          })}
          {categories.length === 0 && <p className="px-3.5 py-3 text-xs text-text-muted">No categories yet.</p>}
        </div>
      </div>

      <div className="space-y-2.5">
        <span className="block text-xs font-bold uppercase tracking-wider text-text-muted">Gender</span>
        <div className="grid grid-cols-3 divide-x divide-zinc-200 border border-border bg-surface">
          {GENDER_OPTIONS.map((gender) => {
            const selected = selectedGenders.includes(gender.value);
            return (
              <button
                key={gender.value}
                type="button"
                onClick={() => applyFilters({ genders: toggle(selectedGenders, gender.value) })}
                className={`px-2 py-2.5 text-xs font-bold uppercase tracking-wider ${
                  selected ? "bg-foreground text-white" : "bg-surface text-foreground hover:bg-surface-muted"
                }`}
              >
                {gender.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2.5">
        <span className="block text-xs font-bold uppercase tracking-wider text-text-muted">Price</span>
        <div className="grid grid-cols-2 gap-1.5">
          {PRICE_PRESETS.map((preset) => {
            const active = minPriceParam === preset.min && maxPriceParam === preset.max;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyFilters({ minPrice: preset.min, maxPrice: preset.max })}
                className={`border px-2.5 py-2.5 text-center text-xs font-bold transition-colors ${
                  active ? "border-foreground bg-foreground text-white" : "border-border bg-surface text-foreground hover:border-foreground"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="store-sort" className="block text-xs font-bold uppercase tracking-wider text-text-muted">Sort By</label>
        <select
          id="store-sort"
          value={sortParam}
          onChange={(event) => applyFilters({ sort: event.target.value })}
          className="w-full cursor-pointer border border-border bg-surface px-3 py-2.5 text-xs font-bold uppercase tracking-wider text-foreground focus:border-foreground focus:outline-none"
        >
          <option value="featured">Featured</option>
          <option value="newest">Newest</option>
          <option value="price-asc">Price: Low to High</option>
          <option value="price-desc">Price: High to Low</option>
        </select>
      </div>

      <div className="grid grid-cols-[1fr_auto] gap-2">
        <Button onClick={() => applyFilters({})}>Apply Filters</Button>
        <Button variant="outline" onClick={clearFilters} aria-label="Clear filters">
          <RotateCcw className="h-3.5 w-3.5" /> Clear
        </Button>
      </div>
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 pb-28 pt-20 sm:px-6 md:pt-28 lg:px-12">
      <div className="flex flex-col justify-between gap-2 border-b border-border pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-widest text-text-muted">Stride Style</p>
          <h1 className="text-2xl font-black uppercase tracking-tight text-foreground sm:text-3xl lg:text-4xl">
            {brandParam === "MunkAndMurphy" ? "Munk & Murphy" : brandParam === "CheatXCode" ? "CheatXCode" : "All Essentials"}
          </h1>
        </div>
        <p className="text-xs font-bold uppercase tracking-wider text-text-muted">
          {loading ? "Loading..." : `${products.length} ${products.length === 1 ? "Item" : "Items"}`}
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-8 pt-6 md:pt-8 lg:grid-cols-[260px_1fr] lg:gap-12">
        <aside className="sticky top-24 hidden border border-border bg-surface-muted p-5 lg:block">
          <div className="mb-5 flex items-center gap-2 border-b border-border pb-3.5 text-sm font-black uppercase tracking-wider text-foreground">
            <SlidersHorizontal className="h-4 w-4" /> Filters
          </div>
          {filterPanel}
        </aside>

        <div className="min-w-0">
          {/* Mobile filter trigger */}
          <div className="mb-5 flex items-center justify-between gap-3 lg:hidden">
            <button
              type="button"
              onClick={() => setFiltersOpen(true)}
              className="inline-flex items-center gap-2 rounded-full border border-foreground bg-foreground px-4 py-2 text-xs font-bold uppercase tracking-wider text-white"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-surface px-1.5 py-0.5 text-[10px] font-bold leading-none text-foreground">{activeFilterCount}</span>
              )}
            </button>
            <select
              aria-label="Sort products"
              value={sortParam}
              onChange={(event) => applyFilters({ sort: event.target.value })}
              className="border border-border bg-surface px-3 py-2 text-xs font-bold uppercase tracking-wider text-foreground"
            >
              <option value="featured">Featured</option>
              <option value="newest">Newest</option>
              <option value="price-asc">Price ↑</option>
              <option value="price-desc">Price ↓</option>
            </select>
          </div>

          {error ? (
            <div className="border border-red-200 bg-red-50 p-6 text-sm text-red-700">
              <p>{error}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>Retry</Button>
            </div>
          ) : loading ? (
            <ProductGridSkeleton count={8} />
          ) : products.length === 0 ? (
            <div className="space-y-3 border border-border bg-surface-muted px-6 py-16 text-center">
              <h2 className="text-xl font-black uppercase tracking-tight text-foreground">No Matching Pieces</h2>
              <p className="mx-auto max-w-sm text-sm leading-relaxed text-text-muted">
                Adjust your filters or view the complete collection.
              </p>
              <Link href="/store" className="inline-block bg-foreground px-6 py-3 text-xs font-bold uppercase tracking-wider text-white hover:opacity-90">
                Reset Filters
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-3.5 gap-y-8 md:grid-cols-3 md:gap-x-6 md:gap-y-10 xl:grid-cols-4">
              {products.map((product, index) => (
                <ProductCard key={product._id} product={product} priority={index < 6} />
              ))}
            </div>
          )}
        </div>
      </div>

      {filtersOpen && (
        <div className="fixed inset-0 z-50 flex h-dvh w-screen flex-col bg-surface lg:hidden" role="dialog" aria-modal="true" aria-label="Store filters">
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
            <span className="flex items-center gap-2 text-sm font-black uppercase tracking-wider">
              <SlidersHorizontal className="h-4 w-4" /> Filters ({products.length})
            </span>
            <button type="button" aria-label="Close filters" onClick={() => setFiltersOpen(false)} className="cursor-pointer border border-border p-2 text-text-secondary">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto bg-surface-muted/70 px-4 py-5">
            <div className="mx-auto max-w-md">{filterPanel}</div>
          </div>
        </div>
      )}
    </div>
  );
}
