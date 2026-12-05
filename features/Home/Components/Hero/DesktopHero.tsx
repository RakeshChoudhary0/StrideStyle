"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { Product, Parent } from "@/features/data";

const DesktopHero = () => {
  const featuredProduct = Product?.[0];
  const secondaryProduct = Product?.[1];
  const featuredParent = Parent?.find((p) => p._id === featuredProduct?.parent);

  const heroImage = featuredProduct?.images?.[0] || "/placeholder.jpg";
  const secondaryImage =
    secondaryProduct?.images?.[0] || featuredProduct?.images?.[1];
  const collectionLabel = featuredParent?.name || "CORE COLLECTION // 01";
  const displayPrice = featuredProduct?.salePrice
    ? `₹${featuredProduct.salePrice.toLocaleString("en-IN")}`
    : "";
  const featuredUrl = featuredProduct?.slug
    ? `/product/${featuredProduct.slug}`
    : "/shop";

  return (
    <div className="w-full bg-white text-zinc-950 select-none pt-14 pb-16 lg:py-20 overflow-hidden">
      <div className="w-full max-w-[1440px] mx-auto px-6 lg:px-12">
        <div className="grid grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Column: Typography, Dual CTAs & Architectural Specs */}
          <div className="col-span-7 flex flex-col justify-between pr-4">
            <div>
              {/* Eyebrow Tag */}
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-zinc-100 border border-zinc-200 mb-6">
                <span className="w-1.5 h-1.5 rounded-full bg-zinc-950 animate-pulse" />
                <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-zinc-700">
                  {collectionLabel}
                </span>
              </div>

              {/* Headline */}
              <h1 className="text-5xl lg:text-7xl xl:text-[5.25rem] font-black uppercase tracking-[-0.03em] leading-[0.92] text-zinc-950 font-streethead mb-6">
                DESIGNED <br />
                <span className="text-zinc-400">TO LIVE IN.</span>
              </h1>

              {/* Subcopy */}
              <p className="text-zinc-600 text-sm lg:text-base leading-relaxed max-w-md mb-9 font-normal">
                Engineered from custom-milled heavyweight cotton. Architectural
                drape, pre-shrunk durability, and uncompromising everyday
                comfort.
              </p>

              {/* Dual Action Buttons */}
              <div className="flex flex-wrap items-center gap-4">
                <Link
                  href="/shop"
                  className="group inline-flex items-center gap-3 px-8 py-4 bg-zinc-950 text-white text-xs font-bold tracking-[0.2em] uppercase transition-all duration-300 border border-zinc-950 hover:bg-white hover:text-zinc-950"
                >
                  EXPLORE COLLECTION
                  <ArrowUpRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </Link>

                <Link
                  href={featuredUrl}
                  className="px-8 py-4 bg-transparent text-zinc-950 text-xs font-bold tracking-[0.2em] uppercase transition-colors duration-200 border border-zinc-300 hover:border-zinc-950"
                >
                  SHOP FEATURED PIECE
                </Link>
              </div>
            </div>

            {/* Technical Spec Bar + Secondary Lookbook Preview */}
            <div className="pt-10 mt-10 border-t border-zinc-200/80 flex items-center justify-between gap-6 max-w-xl">
              <div className="grid grid-cols-3 gap-6 flex-1">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-zinc-400 mb-1">
                    FABRIC WEIGHT
                  </p>
                  <p className="text-xs font-bold uppercase tracking-wider text-zinc-950">
                    320–480 GSM
                  </p>
                </div>
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-zinc-400 mb-1">
                    SILHOUETTE
                  </p>
                  <p className="text-xs font-bold uppercase tracking-wider text-zinc-950">
                    Boxy / Drop
                  </p>
                </div>
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-zinc-400 mb-1">
                    DISPATCH
                  </p>
                  <p className="text-xs font-bold uppercase tracking-wider text-zinc-950">
                    24–48 Hrs
                  </p>
                </div>
              </div>

              {/* Mini Lookbook Thumbnail Pill (if secondary image exists) */}
              {secondaryImage && (
                <Link
                  href={
                    secondaryProduct?.slug
                      ? `/product/${secondaryProduct.slug}`
                      : "/new-arrivals"
                  }
                  className="hidden xl:flex items-center gap-3 pl-6 border-l border-zinc-200 group shrink-0"
                >
                  <div className="relative w-12 h-14 bg-zinc-100 overflow-hidden border border-zinc-200">
                    <Image
                      src={secondaryImage}
                      alt={secondaryProduct?.name || "Lookbook detail"}
                      fill
                      sizes="48px"
                      className="object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div>
                    <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-400 block">
                      LOOK 02
                    </span>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-950 group-hover:text-zinc-500 transition-colors inline-flex items-center gap-1">
                      VIEW DROP <ArrowUpRight className="w-3 h-3" />
                    </span>
                  </div>
                </Link>
              )}
            </div>
          </div>

          {/* Right Column: Editorial Lookbook Card */}
          <div className="col-span-5">
            <Link
              href={featuredUrl}
              className="group relative block w-full aspect-[4/5] bg-zinc-100 overflow-hidden border border-zinc-200"
            >
              <Image
                src={heroImage}
                alt={featuredProduct?.name || "Featured Streetwear Piece"}
                fill
                priority
                sizes="(max-width: 1024px) 45vw, 38vw"
                className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
              />

              {/* Subtle Bottom Vignette */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent opacity-85" />

              {/* Top Right Badge */}
              <div className="absolute top-4 right-4 bg-white/95 backdrop-blur-md px-3 py-1.5 border border-zinc-200 flex items-center gap-1.5">
                <Sparkles className="w-3 h-3 text-zinc-950" />
                <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-950">
                  HERO DROP
                </span>
              </div>

              {/* Bottom Floating Product Bar */}
              {featuredProduct && (
                <div className="absolute bottom-4 left-4 right-4 bg-white/95 backdrop-blur-md p-4 border border-zinc-200 flex items-center justify-between transition-transform duration-300 group-hover:-translate-y-1">
                  <div className="min-w-0 pr-3">
                    <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-400">
                      FEATURED SILHOUETTE
                    </p>
                    <p className="text-sm font-bold text-zinc-950 truncate">
                      {featuredProduct.name}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-sm font-black text-zinc-950">
                      {displayPrice}
                    </span>
                    <span className="w-8 h-8 bg-zinc-950 text-white flex items-center justify-center">
                      <ArrowUpRight className="w-4 h-4" />
                    </span>
                  </div>
                </div>
              )}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DesktopHero;
