import { z } from "zod";

export const reportRangeSchema = z.object({
  range: z.enum(["today", "7d", "30d", "12m"]).default("30d"),
});

export const inventoryQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  filter: z.enum(["all", "low", "out"]).default("all"),
});

export const inventoryUpdateSchema = z.object({
  variantId: z.string().min(1),
  size: z.string().min(1).max(10),
  stock: z.coerce.number().int().min(0).max(100_000),
});

export type ReportRange = z.infer<typeof reportRangeSchema>["range"];
