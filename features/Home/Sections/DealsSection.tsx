"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { Product } from "@/features/data";
import ShowProductCard from "@/Components/Product/ShowProductCard";

const DealsSection = () => {
  const [currentMonth] = useState<string>("December");

  // Filter products with active discounts dynamically
  const renderingList =
    Product?.filter((p) => p.discount > 0).slice(0, 4) || [];

  if (renderingList.length === 0) return null;

  return (
    <section
      aria-label={`${currentMonth} Deals`}
      className="w-full bg-white text-zinc-950 select-none antialiased"
    >
      <div className="w-full max-w-[1440px] mx-auto px-4 md:px-6 lg:px-12 py-10 md:py-20">
        {/* Section Header */}
        <div className="w-full flex items-end justify-between gap-3 mb-5 md:mb-10">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 mb-1">
              <span className="w-1.5 h-1.5 rounded-full bg-zinc-950 shrink-0" />
              <span className="text-[9px] md:text-[10px] font-bold tracking-[0.14em] md:tracking-[0.2em] text-zinc-500 uppercase truncate">
                Curated Markdowns // Limited Run
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl lg:text-3xl font-black uppercase tracking-[0.04em] md:tracking-[0.06em] text-zinc-950 font-streethead leading-none">
              {currentMonth} DEALS
            </h2>
          </div>

          <Link
            href="/shop"
            className="group inline-flex items-center gap-1 text-[10px] md:text-xs font-bold tracking-[0.12em] md:tracking-[0.15em] uppercase text-zinc-950 border-b border-zinc-950 pb-0.5 hover:text-zinc-500 hover:border-zinc-500 transition-colors shrink-0"
          >
            <span>VIEW ALL</span>
            <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        </div>

        {/* 2-Column Grid on Mobile, 4-Column Grid on Desktop */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-5 lg:gap-6">
          {renderingList.map((product, index) => (
            <div key={product._id} className="min-w-0">
              <ShowProductCard product={product} index={index} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default DealsSection;
