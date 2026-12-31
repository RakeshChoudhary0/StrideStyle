import { z } from "zod";
import {
  APPAREL_TYPES,
  BRANDS,
  GENDERS,
  PRODUCT_STATUSES,
  SIZES,
} from "../models/mongo/brand.js";
import { hexColorSchema, slugify } from "./common.js";

export const stockEntrySchema = z.object({
  size: z.string().trim().min(1).max(10),
  stock: z.coerce.number().int().min(0).max(100_000),
});

export const variantInputSchema = z
  .object({
    _id: z.string().optional(),
    color: hexColorSchema,
    colorName: z.string().trim().min(1).max(60),
    sku: z.string().trim().max(60).optional(),
    basePrice: z.coerce.number().min(0).max(1_000_000),
    salePrice: z.coerce.number().min(0).max(1_000_000).optional(),
    discount: z.coerce.number().min(0).max(95).default(0),
    images: z.array(z.string().min(1)).min(1, "Upload at least one image").max(10),
    stock: z.array(stockEntrySchema).min(1, "Add stock for at least one size"),
    isFreeDelivery: z.boolean().default(false),
    isActive: z.boolean().default(true),
  })
  .superRefine((variant, ctx) => {
    const seen = new Set<string>();
    for (const entry of variant.stock) {
      if (seen.has(entry.size)) {
        ctx.addIssue({
          code: "custom",
          path: ["stock"],
          message: `Duplicate size "${entry.size}"`,
        });
        break;
      }
      seen.add(entry.size);
    }
  });

export const saveProductSchema = z.object({
  name: z.string().trim().min(2).max(160),
  description: z.string().max(5000).default(""),
  parentSlug: z.string().trim().min(2).max(180).optional(),
  categorySlug: z.string().trim().min(1).max(100).toLowerCase(),
  brand: z.enum(BRANDS).default("MunkAndMurphy"),
  gender: z.enum(GENDERS).default("unisex"),
  type: z.enum(APPAREL_TYPES).default("Topwear"),
  style: z.string().trim().max(80).default(""),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  isFeatured: z.boolean().default(false),
  status: z.enum(PRODUCT_STATUSES).default("published"),
  variants: z.array(variantInputSchema).min(1, "Add at least one color variant").max(20),
});

export const productFiltersSchema = z.object({
  search: z.string().trim().max(120).optional(),
  categorySlug: z.string().trim().max(100).optional(),
  brand: z.enum(BRANDS).optional(),
  gender: z.enum([...GENDERS, "all"]).optional(),
  type: z.enum([...APPAREL_TYPES, "all"]).optional(),
  stockStatus: z.enum(["all", "in_stock", "low", "out"]).default("all"),
  featured: z.enum(["all", "featured", "standard"]).default("all"),
  status: z.enum([...PRODUCT_STATUSES, "all"]).default("all"),
});

export const featuredBodySchema = z.object({ isFeatured: z.boolean() });
export const statusBodySchema = z.object({ status: z.enum(PRODUCT_STATUSES) });

export const bulkProductActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("publish") }),
  z.object({ type: z.literal("archive") }),
  z.object({ type: z.literal("delete") }),
  z.object({ type: z.literal("featured"), value: z.boolean() }),
  z.object({ type: z.literal("discount"), percent: z.coerce.number().min(0).max(90) }),
]);

export const bulkProductSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(200),
  action: bulkProductActionSchema,
});

export const storeProductQuerySchema = z.object({
  brand: z.enum(BRANDS).optional(),
  category: z.string().trim().max(100).optional(),
  gender: z.string().trim().max(40).optional(),
  type: z.string().trim().max(40).optional(),
  search: z.string().trim().max(120).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  sort: z.enum(["featured", "price-asc", "price-desc", "newest"]).default("featured"),
  featured: z.enum(["true", "false"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(60),
});

export type SaveProductInput = z.infer<typeof saveProductSchema>;
export type VariantInput = z.infer<typeof variantInputSchema>;
export type ProductFilters = z.infer<typeof productFiltersSchema>;
export type StoreProductQuery = z.infer<typeof storeProductQuerySchema>;

/** Derives a URL-safe slug for a color variant. */
export function variantSlug(parentSlug: string, colorName: string): string {
  return `${slugify(parentSlug)}-${slugify(colorName)}`;
}

/** Derives a SKU for a color variant when the admin leaves it blank. */
export function variantSku(parentSlug: string, colorName: string): string {
  const base = slugify(parentSlug).slice(0, 12).replace(/-/g, "").toUpperCase();
  const color = slugify(colorName).slice(0, 6).replace(/-/g, "").toUpperCase();
  return `${base || "STRIDE"}-${color || "CLR"}`;
}

export { SIZES };
