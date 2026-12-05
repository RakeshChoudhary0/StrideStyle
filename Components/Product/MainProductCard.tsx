"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Heart } from "lucide-react";
import { ProductType } from "@/features/data";

export interface ParentColorType {
  colorName: string;
  hex: string;
  productSlug: string;
}

interface ProductCardProps {
  product?: ProductType;
  availableColors?: ParentColorType[];
  priority?: boolean;
}

const MainProductCard: React.FC<ProductCardProps> = ({
  product,
  availableColors,
  priority = false,
}) => {
  const router = useRouter();
  const [currentImgIndex, setCurrentImgIndex] = useState(0);
  const [isLiked, setIsLiked] = useState(false);

  if (!product?.images?.length) return null;

  const hasDiscount = product.discount > 0;
  const hasMultipleImages = product.images.length > 1;
  const displayPrice = product.salePrice || product.basePrice;

  const handlePrevImage = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setCurrentImgIndex((prev) =>
      prev === 0 ? product.images.length - 1 : prev - 1,
    );
  };

  const handleNextImage = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setCurrentImgIndex((prev) =>
      prev === product.images.length - 1 ? 0 : prev + 1,
    );
  };

  const handleLikeToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsLiked((prev) => !prev);
  };

  const handleSwatchClick = (e: React.MouseEvent, slug: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (slug && slug !== product.slug) {
      router.push(`/product/${slug}`);
    }
  };

  return (
    <div className="w-full group select-none">
      <Link href={`/product/${product.slug}`} className="block w-full">
        {/* Sharp 3:4 Studio Image Frame */}
        <div className="relative w-full aspect-[3/4] bg-zinc-100 overflow-hidden mb-3.5 border border-zinc-200/70">
          {/* Top-Left Minimal Badge (Matches ShowProductCard) */}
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

          {/* Top-Right Wishlist Button */}
          <button
            type="button"
            aria-label={isLiked ? "Remove from wishlist" : "Add to wishlist"}
            onClick={handleLikeToggle}
            className="absolute top-3 right-3 z-20 w-7 h-7 bg-white/90 backdrop-blur-xs border border-zinc-200/60 flex items-center justify-center text-zinc-950 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-all duration-200 hover:bg-white cursor-pointer"
          >
            <Heart
              className={`w-3.5 h-3.5 transition-colors duration-200 ${
                isLiked
                  ? "fill-zinc-950 stroke-zinc-950"
                  : "text-zinc-900 stroke-[1.75]"
              }`}
            />
          </button>

          {/* Architectural Gallery Arrows */}
          {hasMultipleImages && (
            <div className="absolute inset-x-2.5 top-1/2 -translate-y-1/2 z-20 flex justify-between items-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
              <button
                type="button"
                aria-label="Previous product image"
                onClick={handlePrevImage}
                className="w-7 h-7 bg-white/95 backdrop-blur-xs border border-zinc-200 flex items-center justify-center text-zinc-950 hover:bg-zinc-950 hover:text-white transition-colors pointer-events-auto cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5 stroke-[2]" />
              </button>
              <button
                type="button"
                aria-label="Next product image"
                onClick={handleNextImage}
                className="w-7 h-7 bg-white/95 backdrop-blur-xs border border-zinc-200 flex items-center justify-center text-zinc-950 hover:bg-zinc-950 hover:text-white transition-colors pointer-events-auto cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5 stroke-[2]" />
              </button>
            </div>
          )}

          {/* Subtle Gallery Position Bars */}
          {hasMultipleImages && (
            <div className="absolute bottom-2.5 inset-x-3 z-20 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
              {product.images.map((_, idx) => (
                <span
                  key={idx}
                  className={`h-[2px] flex-1 transition-colors duration-200 ${
                    idx === currentImgIndex ? "bg-zinc-950" : "bg-zinc-950/25"
                  }`}
                />
              ))}
            </div>
          )}

          {/* Product Image */}
          <Image
            src={product.images[currentImgIndex]}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            priority={priority}
            className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.03]"
          />
        </div>

        {/* Clean Metadata Block Below Frame */}
        <div className="flex flex-col gap-1.5">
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

          {/* Interactive Color Variant Swatches */}
          {availableColors && availableColors.length > 0 && (
            <div className="flex items-center gap-1.5 pt-0.5">
              {availableColors.slice(0, 5).map((colorItem, i) => {
                const isActiveSelection =
                  product.color?.toLowerCase() === colorItem.hex.toLowerCase();

                return (
                  <button
                    key={colorItem.productSlug || i}
                    type="button"
                    title={colorItem.colorName}
                    aria-label={`Select color ${colorItem.colorName}`}
                    onClick={(e) => handleSwatchClick(e, colorItem.productSlug)}
                    style={{ backgroundColor: colorItem.hex }}
                    className={`w-3 h-3 rounded-none border border-zinc-300 transition-transform cursor-pointer hover:scale-110 ${
                      isActiveSelection
                        ? "ring-1 ring-offset-1 ring-zinc-950 border-zinc-950"
                        : ""
                    }`}
                  />
                );
              })}

              {availableColors.length > 5 && (
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 pl-0.5">
                  +{availableColors.length - 5}
                </span>
              )}
            </div>
          )}
        </div>
      </Link>
    </div>
  );
};

export default MainProductCard;
