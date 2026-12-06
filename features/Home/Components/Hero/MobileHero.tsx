"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { Product, Parent } from "@/features/data";

const MobileHero = () => {
  const featuredProduct = Product?.[0];
  const featuredParent = Parent?.find((p) => p._id === featuredProduct?.parent);

  const heroImage = featuredProduct?.images?.[0] || "/placeholder.jpg";
  const collectionLabel =
    featuredParent?.name || "Everyday Heavyweight Collection";
  const displayPrice = featuredProduct?.salePrice
    ? `₹${featuredProduct.salePrice.toLocaleString("en-IN")}`
    : "";

  const featuredUrl = featuredProduct?.slug
    ? `/store/${featuredProduct.slug}`
    : "/store";

  return (
    <div className="w-full bg-white pt-3 pb-8 antialiased">
      {/* Main Editorial Hero Card */}
      <div className="px-4">
        <div className="relative w-full h-[76vh] min-h-[500px] max-h-[660px] rounded-3xl overflow-hidden bg-zinc-900 border border-zinc-200">
          <Image
            src={heroImage}
            alt={collectionLabel}
            fill
            priority
            sizes="(max-width: 768px) calc(100vw - 32px), 1px"
            className="object-cover object-center"
          />

          {/* Dual Gradient for Text Legibility */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/85" />

          <div className="relative h-full p-6 flex flex-col justify-between z-10">
            {/* Top Eyebrow & Headline */}
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-[10px] font-bold uppercase tracking-[0.18em] text-white mb-4">
                {collectionLabel}
              </span>

              <h1 className="text-[2.75rem] leading-[0.9] font-black uppercase tracking-tight text-white font-streethead">
                DESIGNED <br />
                <span className="text-white/75 font-light italic">
                  TO LIVE IN.
                </span>
              </h1>
            </div>

            {/* Bottom Product Spotlight & Primary CTA */}
            <div className="space-y-3">
              {featuredProduct && (
                <Link
                  href={featuredUrl}
                  className="flex items-center justify-between p-3.5 rounded-2xl bg-white/95 backdrop-blur-md border border-white/40 shadow-lg active:scale-[0.98] transition-transform"
                >
                  <div className="pr-3 min-w-0">
                    <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-500">
                      FEATURED DROP
                    </p>
                    <p className="text-xs font-bold text-zinc-950 truncate">
                      {featuredProduct.name}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {displayPrice && (
                      <span className="text-xs font-black text-zinc-950">
                        {displayPrice}
                      </span>
                    )}
                    <span className="w-7 h-7 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-950">
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </Link>
              )}

              <Link
                href="/store"
                className="w-full flex items-center justify-center gap-2 py-4 bg-zinc-950 text-white text-xs font-bold tracking-[0.2em] uppercase rounded-2xl active:scale-[0.98] transition-transform border border-white/15 shadow-xl"
              >
                EXPLORE STORE
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>

        {/* Compact Technical Spec Strip */}
        <div className="grid grid-cols-3 divide-x divide-zinc-200 mt-5 pt-4 border-t border-zinc-100 text-center">
          <div className="px-2">
            <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-zinc-400">
              FABRIC
            </p>
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-950 mt-0.5">
              320–480 GSM
            </p>
          </div>
          <div className="px-2">
            <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-zinc-400">
              SILHOUETTE
            </p>
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-950 mt-0.5">
              Boxy / Drop
            </p>
          </div>
          <div className="px-2">
            <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-zinc-400">
              DISPATCH
            </p>
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-950 mt-0.5">
              24–48 Hrs
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MobileHero;
