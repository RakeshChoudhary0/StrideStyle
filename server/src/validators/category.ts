import { z } from "zod";
import { BRANDS, CATEGORY_STATUSES } from "../models/mongo/brand.js";

export const categoryCreateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(100).toLowerCase().optional(),
  description: z.string().max(1000).default(""),
  image: z.string().max(2000).default(""),
  brand: z.enum(BRANDS).nullable().optional(),
  status: z.enum(CATEGORY_STATUSES).default("active"),
  sortOrder: z.coerce.number().int().min(0).max(1000).default(0),
});

export const categoryUpdateSchema = categoryCreateSchema.partial();

export type CategoryCreateInput = z.infer<typeof categoryCreateSchema>;
export type CategoryUpdateInput = z.infer<typeof categoryUpdateSchema>;
