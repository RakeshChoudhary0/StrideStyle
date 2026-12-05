"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { Parent, Product } from "@/features/data";
import MainProductCard, {
  ParentColorType,
} from "@/Components/Product/MainProductCard";

const ArrivalsSection = () => {
  // Build a fast lookup map for parent color arrays
  const parentColorMap = useMemo(() => {
    const map = new Map<string, ParentColorType[]>();
    Parent?.forEach((p) => {
      map.set(p._id, p.totalColors ?? []);
    });
    return map;
  }, []);

  if (!Product?.length) return null;

  return (
    <section
      aria-label="New Arrivals"
      className="w-full bg-white text-zinc-950 select-none border-b border-zinc-200 antialiased"
    >
      <div className="w-full max-w-[1440px] mx-auto px-4 md:px-6 lg:px-12 py-12 md:py-20">
        {/* Editorial Left-Aligned Header (Matches Hero, Category & Deals Sections) */}
        <div className="w-full flex items-end justify-between mb-6 md:mb-10">
          <div>
            <span className="text-[9px] md:text-[10px] font-bold tracking-[0.2em] uppercase text-zinc-400 block mb-1.5">
              FRESH SEASONAL DROP // HEAVYWEIGHT SILHOUETTES
            </span>
            <h2 className="text-lg md:text-2xl lg:text-3xl font-black uppercase tracking-[0.06em] text-zinc-950 font-streethead">
              NEW ARRIVALS
            </h2>
          </div>

          <Link
            href="/new-arrivals"
            className="group inline-flex items-center gap-1.5 text-[10px] md:text-xs font-bold tracking-[0.15em] uppercase text-zinc-950 md:border-b md:border-zinc-950 md:pb-1 hover:text-zinc-500 hover:border-zinc-500 transition-colors shrink-0"
          >
            EXPLORE FULL DROP
            <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        </div>

        {/* Clean 2-Col Mobile / 4-Col Desktop Catalog Grid */}
        <div className="w-full grid grid-cols-2 gap-x-3.5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 md:gap-x-6 md:gap-y-10">
          {Product.map((prod) => {
            const colors = parentColorMap.get(prod.parent) ?? [];

            return (
              <div key={prod._id} className="w-full">
                <MainProductCard product={prod} availableColors={colors} />
              </div>
            );
          })}
        </div>

        {/* Bottom Architectural CTA */}
        <div className="mt-12 md:mt-16 pt-8 border-t border-zinc-100 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-zinc-400">
            SHOWING {Product.length} CORE SILHOUETTES
          </p>

          <Link
            href="/new-arrivals"
            className="group inline-flex w-full sm:w-auto items-center justify-center gap-2.5 border border-zinc-950 bg-zinc-950 px-8 py-4 text-xs font-bold uppercase tracking-[0.2em] text-white transition-all duration-300 hover:bg-white hover:text-zinc-950"
          >
            VIEW ALL ARRIVALS
            <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        </div>
      </div>
    </section>
  );
};

export default ArrivalsSection;
