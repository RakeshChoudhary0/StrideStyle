"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { categories } from "@/features/categoryData";

const DesktopCategory = () => {
  if (!categories?.length) return null;

  return (
    <div className="w-full max-w-[1440px] mx-auto px-6 lg:px-12 py-20">
      {/* Editorial Left-Aligned Header (Matches Hero New Arrivals) */}
      <div className="w-full flex items-end justify-between mb-10">
        <div>
          <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-zinc-400 block mb-1.5">
            CURATED DEPARTMENTS
          </span>
          <h2 className="text-2xl lg:text-3xl font-black tracking-[0.06em] uppercase text-zinc-950 font-streethead">
            SHOP BY CATEGORY
          </h2>
        </div>

        <Link
          href="/shop"
          className="group inline-flex items-center gap-1.5 text-xs font-bold tracking-[0.15em] uppercase text-zinc-950 border-b border-zinc-950 pb-1 hover:text-zinc-500 hover:border-zinc-500 transition-colors"
        >
          BROWSE FULL CATALOG
          <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </Link>
      </div>

      {/* Minimal 4-Column Editorial Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {categories.map((cat, index) => (
          <Link
            key={cat.id}
            href={cat.linkUrl || "/shop"}
            className="group block w-full"
          >
            {/* Unobstructed 3:4 Image Frame */}
            <div className="relative w-full aspect-[3/4] bg-zinc-100 overflow-hidden mb-3.5 border border-zinc-200/70">
              {/* Index Number Tag */}
              <span className="absolute top-3 left-3 z-20 bg-white/90 backdrop-blur-xs text-zinc-950 text-[9px] font-bold tracking-[0.18em] px-2 py-1 uppercase">
                0{index + 1}
              </span>

              {/* Hover Arrow Indicator */}
              <div className="absolute top-3 right-3 z-20 w-7 h-7 bg-white/90 backdrop-blur-xs flex items-center justify-center text-zinc-950 opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300">
                <ArrowUpRight className="w-3.5 h-3.5" />
              </div>

              <Image
                src={cat.imgUrl}
                alt={cat.title}
                fill
                sizes="(max-width: 1024px) 50vw, 25vw"
                className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.03]"
              />
            </div>

            {/* Clean Metadata Row Below Frame */}
            <div className="flex items-baseline justify-between gap-4">
              <h3 className="text-xs lg:text-[13px] font-bold tracking-[0.08em] text-zinc-950 uppercase font-streethead truncate group-hover:text-zinc-500 transition-colors">
                {cat.title}
              </h3>

              {cat.count && (
                <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400 shrink-0">
                  {cat.count} PIECES
                </span>
              )}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};

export default DesktopCategory;
