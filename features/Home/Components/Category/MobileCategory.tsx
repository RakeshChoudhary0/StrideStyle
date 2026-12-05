"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { categories } from "@/features/categoryData";

const MobileCategory = () => {
  if (!categories?.length) return null;

  return (
    <div className="w-full py-10 px-4 bg-white border-t border-zinc-100">
      {/* Header Aligned with MobileHero */}
      <div className="mb-4 flex items-end justify-between">
        <div>
          <span className="text-[9px] font-bold tracking-[0.18em] uppercase text-zinc-400 block mb-0.5">
            DEPARTMENTS
          </span>
          <h2 className="text-xs font-black uppercase tracking-[0.16em] text-zinc-950 font-streethead">
            SHOP BY CATEGORY
          </h2>
        </div>

        <Link
          href="/shop"
          className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-500 active:text-zinc-950"
        >
          VIEW ALL
          <ArrowUpRight className="w-3 h-3" />
        </Link>
      </div>

      {/* 2-Column 3:4 Editorial Grid (Matches MobileHero Mini-Shelf) */}
      <div className="grid grid-cols-2 gap-3.5">
        {categories.map((cat) => (
          <Link
            key={cat.id}
            href={cat.linkUrl || "/shop"}
            className="group block active:scale-[0.98] transition-transform duration-150"
          >
            <div className="relative w-full aspect-[3/4] rounded-2xl overflow-hidden bg-zinc-100 mb-2 border border-zinc-200/70">
              <Image
                src={cat.imgUrl}
                alt={cat.title}
                fill
                sizes="(max-width: 768px) calc(50vw - 23px), 1px"
                className="object-cover object-center transition-transform duration-300 group-active:scale-105"
              />
            </div>

            <div className="flex items-center justify-between gap-2 px-0.5">
              <h3 className="text-[11px] font-bold text-zinc-950 uppercase tracking-wider font-streethead truncate">
                {cat.title}
              </h3>
              {cat.count && (
                <span className="text-[10px] font-medium text-zinc-400 shrink-0">
                  ({cat.count})
                </span>
              )}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};

export default MobileCategory;
