"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { Product } from "@/features/data";
import ShowProductCard from "@/Components/Product/ShowProductCard";

const MONTHS = [
  "JANUARY",
  "FEBRUARY",
  "MARCH",
  "APRIL",
  "MAY",
  "JUNE",
  "JULY",
  "AUGUST",
  "SEPTEMBER",
  "OCTOBER",
  "NOVEMBER",
  "DECEMBER",
] as const;

function getCurrentMonthLabel(): string {
  const monthIndex = new Date().getMonth();
  return MONTHS[monthIndex] ?? "FEATURED";
}

const DealsSection = () => {
  const [currentMonth, setCurrentMonth] = useState<string>("");

  useEffect(() => {
    setCurrentMonth(getCurrentMonthLabel());
  }, []);

  // Filter products with active discounts dynamically
  const renderingList =
    Product?.filter((p) => p.discount > 0).slice(0, 4) || [];

  if (renderingList.length === 0) return null;

  return (
    <section
      aria-label={`${currentMonth} Deals`}
      className="w-full bg-white text-zinc-950 select-none border-b border-zinc-200 antialiased overflow-hidden"
    >
      <div className="w-full max-w-[1440px] mx-auto px-4 md:px-6 lg:px-12 py-12 md:py-20">
        {/* Editorial Left-Aligned Header (Matches Hero & Category Sections) */}
        <div className="w-full flex items-end justify-between mb-6 md:mb-10">
          <div>
            <div className="inline-flex items-center gap-2 mb-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-zinc-950 animate-pulse" />
              <span className="text-[9px] md:text-[10px] font-bold tracking-[0.2em] text-zinc-400 uppercase">
                CURATED MARKDOWNS // LIMITED RUN
              </span>
            </div>

            <h2 className="text-lg md:text-2xl lg:text-3xl font-black uppercase tracking-[0.06em] text-zinc-950 font-streethead">
              {currentMonth} DEALS
            </h2>
          </div>

          <Link
            href="/shop"
            className="group inline-flex items-center gap-1.5 text-[10px] md:text-xs font-bold tracking-[0.15em] uppercase text-zinc-950 md:border-b md:border-zinc-950 md:pb-1 hover:text-zinc-500 hover:border-zinc-500 transition-colors shrink-0"
          >
            VIEW ALL OFFERS
            <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        </div>

        {/* Fluid Adaptive Shelf: Snap Carousel on Mobile/Tablet -> 4-Column Grid on Desktop */}
        <div className="w-full relative">
          <div className="flex gap-4 md:gap-5 overflow-x-auto pb-2 lg:pb-0 no-scrollbar snap-x snap-mandatory lg:grid lg:grid-cols-4 lg:gap-6 lg:overflow-visible">
            {renderingList.map((product, index) => (
              <div
                key={product._id}
                className="min-w-[68vw] sm:min-w-[44vw] md:min-w-[34vw] lg:min-w-0 snap-start shrink-0"
              >
                <ShowProductCard product={product} index={index} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default DealsSection;
