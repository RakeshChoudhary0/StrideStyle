import { z } from "zod";
import { BRANDS, CATEGORY_STATUSES, GENDERS, PRODUCT_STATUSES } from "../models/mongo/brand.js";

export const objectIdSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, "must be a valid Mongo id");

export const idParamSchema = z.object({ id: z.string().min(1).max(200) });
export const slugParamSchema = z.object({ slug: z.string().min(1).max(200) });

export const brandSchema = z.enum(BRANDS);
export const productStatusSchema = z.enum(PRODUCT_STATUSES);
export const categoryStatusSchema = z.enum(CATEGORY_STATUSES);
export const genderSchema = z.enum(GENDERS);
export const hexColorSchema = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, "must be a valid hex color");

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-");
}

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
});

export function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}
