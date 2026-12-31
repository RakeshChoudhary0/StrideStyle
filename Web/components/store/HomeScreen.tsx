"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, RefreshCw, Mail } from "lucide-react";
import { fetchHomeData } from "@/features/data";
import type { Category, StoreProduct } from "@/types";
import ProductCard from "@/components/store/ProductCard";
import { ProductGridSkeleton } from "@/components/ui/Skeleton";
import { Button } from "@/components/ui/Button";

interface HomeData {
  featured: StoreProduct[];
  arrivals: StoreProduct[];
  deals: StoreProduct[];
  categories: Category[];
}

const BRANDS = [
  {
    href: "/brands/munkandmurphy",
    name: "Munk & Murphy",
    tagline: "T-Shirts",
    copy: "Heavyweight boxy tees and graphic drops cut from 240–320 GSM cotton. Built to outlast the season.",
    accent: "from-zinc-900 via-zinc-800 to-zinc-700",
  },
  {
    href: "/brands/cheatxcode",
    name: "CheatXCode",
    tagline: "Trousers & Trackpants",
    copy: "Parachute trousers, utility cargos and tapered trackpants built to move with you, not against you.",
    accent: "from-stone-900 via-stone-800 to-stone-700",
  },
];

export default function HomeScreen() {
  const [data, setData] = useState<HomeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await fetchHomeData());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the store.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const heroProduct = data?.featured[0] ?? data?.arrivals[0];

  return (
    <div className="w-full">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border bg-surface">
        <div className="mx-auto grid w-full max-w-[1600px] grid-cols-1 items-stretch lg:grid-cols-12">
          <div className="flex flex-col justify-center px-6 py-16 sm:px-10 sm:py-20 lg:col-span-5 lg:px-16 lg:py-28 xl:px-24">
            <span className="mb-6 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-text-muted">
              <span className="h-px w-8 bg-accent" />
              Munk & Murphy · CheatXCode
            </span>
            <h1 className="font-display text-5xl font-medium leading-[0.95] tracking-tight text-foreground sm:text-6xl lg:text-7xl xl:text-8xl">
              Designed
              <br />
              <span className="italic text-text-secondary">to live in.</span>
            </h1>
            <p className="mt-6 max-w-md text-sm leading-relaxed text-text-secondary lg:text-base">
              Heavyweight t-shirts from Munk & Murphy. Trousers and trackpants from CheatXCode.
              Built for everyday wear, delivered across India.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-3">
              <Link
                href="/store"
                className="group inline-flex items-center gap-3 bg-foreground px-8 py-4 text-xs font-semibold uppercase tracking-[0.2em] text-background transition-opacity hover:opacity-90"
              >
                Explore Store
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
              <Link
                href="/brands/munkandmurphy"
                className="inline-flex items-center gap-2 border border-border px-8 py-4 text-xs font-semibold uppercase tracking-[0.2em] text-foreground transition-colors hover:border-foreground"
              >
                Shop T-Shirts
              </Link>
            </div>
          </div>

          <Link
            href={heroProduct ? `/store/${heroProduct.slug}` : "/store"}
            className="group relative block aspect-[4/5] w-full overflow-hidden bg-surface-muted lg:col-span-7 lg:aspect-auto"
          >
            {heroProduct?.images[0] ? (
              <Image
                src={heroProduct.images[0]}
                alt={heroProduct.productName}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 58vw"
                className="object-cover object-center transition-transform duration-1000 group-hover:scale-[1.03]"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xs font-semibold uppercase tracking-widest text-text-muted">
                {loading ? "Loading..." : "New drop coming soon"}
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
            {heroProduct && (
              <div className="absolute inset-x-6 bottom-6 flex items-center justify-between border border-white/20 bg-white/90 p-4 backdrop-blur sm:inset-x-8 sm:bottom-8 sm:p-5">
                <div className="min-w-0 pr-3">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-text-muted">Featured piece</p>
                  <p className="truncate text-sm font-semibold text-foreground">{heroProduct.productName}</p>
                </div>
                <span className="shrink-0 text-sm font-black text-foreground">
                  ₹{(heroProduct.salePrice || heroProduct.basePrice).toLocaleString("en-IN")}
                </span>
              </div>
            )}
          </Link>
        </div>
      </section>

      {error && (
        <section className="mx-auto max-w-[1600px] px-6 py-8 sm:px-10 lg:px-16">
          <div className="flex flex-col items-start gap-3 border border-red-200 bg-red-50 p-5 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => void load()}>
              <RefreshCw className="h-3.5 w-3.5" /> Retry
            </Button>
          </div>
        </section>
      )}

      {/* Marquee */}
      <section className="overflow-hidden border-b border-border bg-surface-muted py-4">
        <div className="flex w-max animate-[marquee_30s_linear_infinite] gap-12 whitespace-nowrap text-xs font-semibold uppercase tracking-[0.3em] text-text-muted">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="flex items-center gap-12">
              <span>Heavyweight Cotton</span>
              <span className="text-accent">✦</span>
              <span>Boxy Fits</span>
              <span className="text-accent">✦</span>
              <span>Parachute Trousers</span>
              <span className="text-accent">✦</span>
              <span>Munk & Murphy</span>
              <span className="text-accent">✦</span>
              <span>CheatXCode</span>
              <span className="text-accent">✦</span>
              <span>Made to Last</span>
              <span className="text-accent">✦</span>
            </div>
          ))}
        </div>
      </section>

      {/* Shop by brand */}
      <section className="mx-auto w-full max-w-[1600px] px-6 py-16 sm:px-10 lg:px-16 lg:py-24">
        <div className="mb-10 flex items-end justify-between gap-6">
          <div>
            <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.28em] text-text-muted">Two labels, one wardrobe</span>
            <h2 className="font-display text-3xl font-medium tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              Shop by Brand
            </h2>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {BRANDS.map((brand) => (
            <Link
              key={brand.href}
              href={brand.href}
              className={`group relative flex min-h-[320px] flex-col justify-between overflow-hidden bg-gradient-to-br ${brand.accent} p-8 text-white sm:min-h-[400px] sm:p-12`}
            >
              <div>
                <span className="inline-block border border-white/30 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-white/80">
                  {brand.tagline}
                </span>
                <h3 className="mt-6 font-display text-4xl font-medium tracking-tight sm:text-5xl">{brand.name}</h3>
                <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/70">{brand.copy}</p>
              </div>
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em]">
                Explore {brand.name}
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Categories */}
      <section className="border-t border-border bg-surface">
        <div className="mx-auto w-full max-w-[1600px] px-6 py-16 sm:px-10 lg:px-16 lg:py-24">
          <div className="mb-10 flex items-end justify-between gap-6">
            <div>
              <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.28em] text-text-muted">Curated departments</span>
              <h2 className="font-display text-3xl font-medium tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                Shop by Category
              </h2>
            </div>
            <Link href="/store" className="hidden items-center gap-1.5 border-b border-foreground pb-1 text-xs font-semibold uppercase tracking-[0.18em] text-foreground hover:border-text-muted hover:text-text-muted sm:inline-flex">
              Full Catalog <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {loading && !data ? (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="aspect-[3/4] animate-pulse bg-surface-muted" />
              ))}
            </div>
          ) : data && data.categories.length > 0 ? (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {data.categories.slice(0, 4).map((category, index) => (
                <Link key={category.id} href={`/store?category=${category.slug}`} className="group block">
                  <div className="relative mb-4 aspect-[3/4] w-full overflow-hidden bg-surface-muted">
                    {category.image ? (
                      <Image src={category.image} alt={category.name} fill sizes="(max-width: 1024px) 50vw, 25vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
                    ) : null}
                    <span className="absolute left-4 top-4 text-[10px] font-semibold uppercase tracking-[0.2em] text-white mix-blend-difference">
                      0{index + 1}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="truncate text-xs font-semibold uppercase tracking-wide text-foreground group-hover:text-text-secondary lg:text-[13px]">
                      {category.name}
                    </h3>
                    <span className="shrink-0 text-[11px] font-medium uppercase tracking-wider text-text-muted">
                      {category.productCount} {category.productCount === 1 ? "style" : "styles"}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            !error && <p className="text-sm text-text-muted">Categories will appear here once the catalog is seeded.</p>
          )}
        </div>
      </section>

      {/* Deals */}
      {(loading || (data && data.deals.length > 0)) && (
        <section className="mx-auto w-full max-w-[1600px] px-6 py-16 sm:px-10 lg:px-16 lg:py-24">
          <div className="mb-10 flex items-end justify-between gap-6">
            <div>
              <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.28em] text-text-muted">Curated markdowns</span>
              <h2 className="font-display text-3xl font-medium tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                Deals of the Month
              </h2>
            </div>
            <Link href="/store?sort=price-asc" className="hidden items-center gap-1.5 border-b border-foreground pb-1 text-xs font-semibold uppercase tracking-[0.18em] text-foreground hover:border-text-muted hover:text-text-muted sm:inline-flex">
              View All <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {loading && !data ? (
            <ProductGridSkeleton count={4} />
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-4 md:gap-x-6 md:gap-y-12">
              {data?.deals.map((product, index) => (
                <ProductCard key={product._id} product={product} priority={index < 4} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* New arrivals */}
      <section className="border-t border-border bg-surface">
        <div className="mx-auto w-full max-w-[1600px] px-6 py-16 sm:px-10 lg:px-16 lg:py-24">
          <div className="mb-10 flex items-end justify-between gap-6">
            <div>
              <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.28em] text-text-muted">Fresh seasonal drop</span>
              <h2 className="font-display text-3xl font-medium tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                New Arrivals
              </h2>
            </div>
            <Link href="/store" className="hidden items-center gap-1.5 border-b border-foreground pb-1 text-xs font-semibold uppercase tracking-[0.18em] text-foreground hover:border-text-muted hover:text-text-muted sm:inline-flex">
              Explore Full Drop <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {loading && !data ? (
            <ProductGridSkeleton count={8} />
          ) : data && data.arrivals.length > 0 ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-4 md:gap-x-6 md:gap-y-12">
              {data.arrivals.map((product, index) => (
                <ProductCard key={product._id} product={product} priority={index < 4} />
              ))}
            </div>
          ) : (
            !error && (
              <div className="border border-border bg-surface-muted p-10 text-center text-sm text-text-muted">
                No products yet. Run the server seed script to load the catalog.
              </div>
            )
          )}
        </div>
      </section>

      {/* Brand story */}
      <section className="mx-auto w-full max-w-[1600px] px-6 py-16 sm:px-10 lg:px-16 lg:py-24">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.28em] text-text-muted">Our story</span>
            <h2 className="font-display text-3xl font-medium tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              Clothes made to be worn, not saved.
            </h2>
            <p className="mt-6 text-sm leading-relaxed text-text-secondary lg:text-base">
              StrideStyle brings together two labels under one roof. Munk & Murphy builds heavyweight
              tees with a boxy, unhurried fit. CheatXCode cuts trousers and trackpants that move the way
              you do. Together they make a wardrobe that works every day of the week.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 border-b border-foreground pb-1 text-xs font-semibold uppercase tracking-[0.18em] text-foreground hover:border-text-muted hover:text-text-muted"
              >
                Get in touch <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
          <div className="relative aspect-[4/5] w-full overflow-hidden bg-surface-muted lg:col-span-7">
            <div className="absolute inset-0 flex items-center justify-center text-xs font-semibold uppercase tracking-widest text-text-muted">
              Brand imagery
            </div>
          </div>
        </div>
      </section>

      {/* Newsletter */}
      <section className="border-t border-border bg-foreground text-background">
        <div className="mx-auto w-full max-w-[1600px] px-6 py-16 sm:px-10 lg:px-16 lg:py-24">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.28em] text-background/60">Newsletter</span>
              <h2 className="font-display text-3xl font-medium tracking-tight sm:text-4xl lg:text-5xl">
                First access to new drops.
              </h2>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-background/70">
                Join the list for early releases, restocks and members-only offers.
              </p>
            </div>
            <form className="lg:col-span-6" onSubmit={(e) => e.preventDefault()}>
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-background/50" />
                  <input
                    type="email"
                    placeholder="your@email.com"
                    aria-label="Email address"
                    className="w-full border border-background/30 bg-transparent px-11 py-4 text-sm text-background placeholder:text-background/50 focus:border-background focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="bg-background px-8 py-4 text-xs font-semibold uppercase tracking-[0.2em] text-foreground transition-opacity hover:opacity-90"
                >
                  Subscribe
                </button>
              </div>
              <p className="mt-3 text-[11px] text-background/50">No spam. Unsubscribe anytime.</p>
            </form>
          </div>
        </div>
      </section>

      {/* Trust strip */}
      <section className="border-t border-border bg-surface">
        <div className="mx-auto w-full max-w-[1600px] px-6 py-12 sm:px-10 lg:px-16">
          <div className="grid grid-cols-2 gap-6 text-xs text-text-secondary sm:grid-cols-4">
            {[
              ["320 GSM+", "Heavyweight fabrics"],
              ["24–48 hrs", "Dispatch window"],
              ["7-day", "Easy size exchange"],
              ["Razorpay / COD", "Secure checkout"],
            ].map(([title, copy]) => (
              <div key={title} className="border-l border-border pl-4">
                <p className="text-sm font-semibold uppercase tracking-wide text-foreground">{title}</p>
                <p className="mt-1">{copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
