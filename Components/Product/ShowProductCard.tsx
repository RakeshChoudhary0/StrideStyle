"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ProductType } from "@/features/data";

interface ProductCardProps {
  product: ProductType;
  index: number;
}

const ShowProductCard: React.FC<ProductCardProps> = ({ product, index }) => {
  if (!product?.images?.[0]) return null;

  const hasDiscount = product.discount > 0;
  const displayPrice = product.salePrice || product.basePrice;
  const secondaryImage = product.images[1];

  return (
    <Link
      href={`/store/${product.slug}`}
      className="group block w-full select-none"
    >
      {/* Image Frame */}
      <div className="relative w-full aspect-[3/4] bg-zinc-100 border border-zinc-200/70 overflow-hidden mb-3.5">
        {/* Minimal Corner Tag */}
        <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5">
          {hasDiscount ? (
            <span className="bg-zinc-950 text-white text-[9px] font-bold tracking-[0.18em] px-2 py-1 uppercase">
              -{product.discount}%
            </span>
          ) : (
            <span className="bg-white/90 backdrop-blur-xs text-zinc-950 text-[9px] font-bold tracking-[0.18em] px-2 py-1 uppercase">
              NEW
            </span>
          )}
        </div>

        {/* Subtle Hover Action Indicator */}
        <div className="absolute top-3 right-3 z-20 w-7 h-7 bg-white/90 backdrop-blur-xs border border-zinc-200/60 flex items-center justify-center text-zinc-950 opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300">
          <ArrowUpRight className="w-3.5 h-3.5" />
        </div>

        {/* Primary Product Image */}
        <Image
          src={product.images[0]}
          alt={product.name}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          priority={index < 4}
          className={`object-cover object-center transition-all duration-700 ease-out ${
            secondaryImage
              ? "group-hover:opacity-0"
              : "group-hover:scale-[1.03]"
          }`}
        />

        {/* Secondary Hover Image */}
        {secondaryImage && (
          <Image
            src={secondaryImage}
            alt={`${product.name} alternate view`}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover object-center opacity-0 scale-[1.03] group-hover:opacity-100 group-hover:scale-100 transition-all duration-700 ease-out"
          />
        )}
      </div>

      {/* Minimal Metadata Below Frame */}
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-xs md:text-[13px] font-bold tracking-wide text-zinc-950 uppercase font-streethead truncate group-hover:text-zinc-500 transition-colors">
          {product.name}
        </h3>

        <div className="flex items-baseline gap-1.5 shrink-0">
          <span className="text-xs md:text-[13px] font-bold text-zinc-950">
            ₹{displayPrice.toLocaleString("en-IN")}
          </span>
          {hasDiscount && (
            <span className="text-[11px] font-medium line-through text-zinc-400">
              ₹{product.basePrice.toLocaleString("en-IN")}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
};

export default ShowProductCard;
