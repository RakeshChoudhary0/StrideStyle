import { Product } from "../models/mongo/Product.js";
import { Variant } from "../models/mongo/Variant.js";
import { badRequest, notFound } from "../lib/errors.js";
import type { inventoryQuerySchema } from "../validators/reports.js";
import type { z } from "zod";

type AnyDoc = Record<string, any>;
type InventoryQuery = z.infer<typeof inventoryQuerySchema>;

export interface InventoryRowDTO {
  sku: string;
  parentId: string;
  variantId: string;
  productName: string;
  colorName: string;
  colorHex: string;
  size: string;
  image: string;
  categorySlug: string;
  salePrice: number;
  stock: number;
  stockValue: number;
}

export interface InventoryResponse {
  summary: {
    totalSkus: number;
    lowStockCount: number;
    outOfStockCount: number;
    inventoryValue: number;
  };
  rows: InventoryRowDTO[];
}

export async function getInventory(
  query: InventoryQuery,
  lowStockThreshold: number,
): Promise<InventoryResponse> {
  const products = (await Product.find().lean()) as AnyDoc[];
  const variants = (await Variant.find().lean()) as AnyDoc[];
  const productMap = new Map(products.map((product) => [String(product._id), product]));

  const allRows: InventoryRowDTO[] = [];
  for (const variant of variants) {
    const product = productMap.get(String(variant.product));
    if (!product) continue;
    for (const entry of variant.stock ?? []) {
      const sku = variant.sku ? `${variant.sku}-${entry.size}` : `${String(variant._id)}-${entry.size}`;
      const salePrice = Number(variant.salePrice ?? variant.basePrice ?? 0);
      allRows.push({
        sku,
        parentId: String(product._id),
        variantId: String(variant._id),
        productName: product.name,
        colorName: variant.colorName,
        colorHex: variant.color,
        size: entry.size,
        image: (variant.images ?? [])[0] ?? "",
        categorySlug: product.categorySlug,
        salePrice,
        stock: Number(entry.stock ?? 0),
        stockValue: salePrice * Number(entry.stock ?? 0),
      });
    }
  }

  const summary = {
    totalSkus: allRows.length,
    lowStockCount: allRows.filter((row) => row.stock > 0 && row.stock <= lowStockThreshold).length,
    outOfStockCount: allRows.filter((row) => row.stock === 0).length,
    inventoryValue: allRows.reduce((sum, row) => sum + row.stockValue, 0),
  };

  const rows = allRows.filter((row) => {
    if (query.filter === "low" && !(row.stock > 0 && row.stock <= lowStockThreshold)) return false;
    if (query.filter === "out" && row.stock !== 0) return false;
    if (query.search) {
      const term = query.search.toLowerCase();
      if (
        !row.productName.toLowerCase().includes(term) &&
        !row.colorName.toLowerCase().includes(term) &&
        !row.sku.toLowerCase().includes(term)
      ) {
        return false;
      }
    }
    return true;
  });

  return { summary, rows };
}

export async function updateStock(variantId: string, size: string, stock: number): Promise<void> {
  if (!/^[a-fA-F0-9]{24}$/.test(variantId)) throw badRequest("Invalid variant id.");
  const variant = (await Variant.findById(variantId).lean()) as AnyDoc | null;
  if (!variant) throw notFound("Variant");

  const entries: AnyDoc[] = variant.stock ?? [];
  const existing = entries.find((entry) => entry.size === size);
  if (!existing) throw notFound("Variant size");

  const result = await Variant.updateOne(
    { _id: variantId, "stock.size": size },
    { $set: { "stock.$.stock": stock } },
  );
  if (result.matchedCount === 0) throw notFound("Variant size");
}
