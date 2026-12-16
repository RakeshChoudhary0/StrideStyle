import { and, asc, desc, eq, inArray, ne } from 'drizzle-orm';
import { z } from 'zod';
import { isUniqueViolation } from '../db/errors.js';
import { liveProductFilter, liveVariantFilter } from '../db/live.js';
import {
  categories,
  products,
  productVariants,
  storeSettings,
  variantStock,
} from '../db/schema/index.js';
import type { AppDatabase, AppTransaction } from '../db/types.js';
import { buildSku } from '../domain/sku.js';
import { isLowStock, isOutOfStock } from '../domain/stock-status.js';
import { AppError } from '../lib/errors.js';
import { newId } from '../lib/ids.js';
import { slugify } from '../lib/slug.js';
import {
  toProductGroupDto,
  toVariantDto,
  type ProductGroupDto,
  type StockDto,
} from './catalog.serializers.js';
import { adjust, removeSize } from './stock.service.js';

const DEFAULT_LOW_STOCK_THRESHOLD = 5;

type DbExecutor = AppDatabase | AppTransaction;
type VariantRow = typeof productVariants.$inferSelect;

const stockEntrySchema = z.object({
  size: z.string().trim().min(1).max(20),
  stock: z.number().int().min(0).max(1_000_000),
});

const stockListSchema = z
  .array(stockEntrySchema)
  .max(50)
  .superRefine((entries, ctx) => {
    const seen = new Set<string>();
    entries.forEach((entry, index) => {
      if (seen.has(entry.size)) {
        ctx.addIssue({
          code: 'custom',
          path: [index, 'size'],
          message: `Duplicate size "${entry.size}".`,
        });
      }
      seen.add(entry.size);
    });
  });

const loadedStockSchema = z.record(
  z.string().trim().min(1).max(20),
  z.number().int().min(0).max(1_000_000),
);

const variantInputSchema = z.object({
  /** Existing ids update in place; missing or `temp-` ids create rows. */
  _id: z.string().min(1).max(200).optional(),
  color: z.string().trim().min(1).max(40),
  colorName: z.string().trim().min(1).max(120),
  basePrice: z.number().int().min(0).max(10_000_000),
  discount: z.number().int().min(0).max(100),
  images: z.array(z.string().min(1).max(4000)).max(20).default([]),
  stock: stockListSchema,
  /**
   * The stock the editor saw when the form was loaded, per size. Existing
   * sizes are written as `stock - loadedStock` so an order that happened
   * while the form was open is not reverted. Omit it and the size is left
   * untouched; new sizes ignore it and open with `stock`.
   */
  loadedStock: loadedStockSchema.optional(),
});

const variantsSchema = z
  .array(variantInputSchema)
  .min(1)
  .max(50)
  .superRefine((variants, ctx) => {
    const seen = new Set<string>();
    variants.forEach((variant, index) => {
      if (!variant._id || variant._id.startsWith('temp-')) {
        return;
      }
      if (seen.has(variant._id)) {
        ctx.addIssue({
          code: 'custom',
          path: [index, '_id'],
          message: 'Duplicate variant id.',
        });
      }
      seen.add(variant._id);
    });
  });

/** SaveProductPayload. salePrice, sizes and totalColors are server-derived. */
export const saveProductSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().max(2000).default(''),
  parentSlug: z.string().trim().max(160).default(''),
  categorySlug: z.string().trim().min(1).max(120),
  gender: z.enum(['mens', 'womens', 'unisex']),
  type: z.enum(['Topwear', 'Bottomwear']),
  style: z.string().trim().max(120).default(''),
  isFeatured: z.boolean().default(false),
  status: z.enum(['published', 'draft', 'archived']).default('draft'),
  isFreeDelivery: z.boolean().default(false),
  variants: variantsSchema,
});

export const productFiltersSchema = z.object({
  search: z.string().trim().max(200).optional(),
  categorySlug: z.string().trim().min(1).max(120).optional(),
  gender: z.enum(['mens', 'womens', 'unisex', 'all']).optional(),
  type: z.enum(['Topwear', 'Bottomwear', 'all']).optional(),
  stockStatus: z.enum(['all', 'in_stock', 'low', 'out']).optional(),
  featured: z.enum(['all', 'featured', 'standard']).optional(),
  status: z.enum(['published', 'draft', 'archived', 'all']).optional(),
});

/** The exact action union from bulkUpdateProducts in src/services/api.ts. */
export const bulkActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('publish') }),
  z.object({ type: z.literal('archive') }),
  z.object({ type: z.literal('delete') }),
  z.object({ type: z.literal('featured'), value: z.boolean() }),
  z.object({ type: z.literal('discount'), percent: z.number().int().min(0).max(100) }),
]);

export const bulkUpdateSchema = z.object({
  ids: z.array(z.string().min(1).max(200)).min(1).max(200),
  action: bulkActionSchema,
});

export type SaveProductInput = z.infer<typeof saveProductSchema>;
export type VariantInput = z.infer<typeof variantInputSchema>;
export type ProductFilters = z.infer<typeof productFiltersSchema>;
export type BulkUpdateInput = z.infer<typeof bulkUpdateSchema>;
export type BulkAction = BulkUpdateInput['action'];

function productNotFound(): AppError {
  return new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
}

function variantNotFound(id: string): AppError {
  return new AppError(404, 'VARIANT_NOT_FOUND', `Variant "${id}" not found on this product.`);
}

function slugTaken(slug: string): AppError {
  return new AppError(409, 'SLUG_TAKEN', `Slug "${slug}" is already in use.`);
}

function invalidSlug(): AppError {
  return new AppError(400, 'INVALID_SLUG', 'A slug could not be generated from that name.');
}

function invalidCategory(): AppError {
  return new AppError(400, 'INVALID_CATEGORY', 'The selected category does not exist.');
}

function resolveParentSlug(name: string, requested: string): string {
  const slug = requested.trim() || slugify(name);
  if (!slug) {
    throw invalidSlug();
  }
  return slug;
}

async function lowStockThreshold(executor: DbExecutor): Promise<number> {
  const [row] = await executor
    .select({ lowStockThreshold: storeSettings.lowStockThreshold })
    .from(storeSettings)
    .where(eq(storeSettings.id, 1));

  return row?.lowStockThreshold ?? DEFAULT_LOW_STOCK_THRESHOLD;
}

async function loadStockByVariant(
  executor: DbExecutor,
  variantIds: string[],
): Promise<Map<string, StockDto[]>> {
  const byVariant = new Map<string, StockDto[]>();
  if (variantIds.length === 0) {
    return byVariant;
  }

  const rows = await executor
    .select({
      variantId: variantStock.variantId,
      size: variantStock.size,
      stock: variantStock.stock,
    })
    .from(variantStock)
    .innerJoin(productVariants, eq(productVariants.id, variantStock.variantId))
    .where(and(liveVariantFilter(), inArray(variantStock.variantId, variantIds)));

  for (const row of rows) {
    const entries = byVariant.get(row.variantId) ?? [];
    entries.push({ size: row.size, stock: row.stock });
    byVariant.set(row.variantId, entries);
  }

  return byVariant;
}

async function loadLiveVariantRows(
  executor: DbExecutor,
  productId: string,
): Promise<VariantRow[]> {
  return executor
    .select()
    .from(productVariants)
    .where(and(eq(productVariants.productId, productId), liveVariantFilter()))
    .orderBy(asc(productVariants.createdAt), asc(productVariants.id));
}

async function loadProductGroup(
  executor: DbExecutor,
  id: string,
): Promise<ProductGroupDto> {
  const [parent] = await executor
    .select()
    .from(products)
    .where(and(eq(products.id, id), liveProductFilter()));

  if (!parent) {
    throw productNotFound();
  }

  const variantRows = await loadLiveVariantRows(executor, id);
  const stockByVariant = await loadStockByVariant(
    executor,
    variantRows.map((row) => row.id),
  );

  const variants = variantRows.map((row) =>
    toVariantDto(row, stockByVariant.get(row.id) ?? []),
  );

  return toProductGroupDto(parent, variants);
}

/**
 * GET /products. Same filter semantics as getProducts in api.ts, except low
 * and out read the shared stock-status definitions.
 */
export async function listProducts(
  db: AppDatabase,
  filters: ProductFilters,
): Promise<ProductGroupDto[]> {
  const threshold = await lowStockThreshold(db);
  const conditions = [liveProductFilter()];

  if (filters.categorySlug && filters.categorySlug !== 'all') {
    conditions.push(eq(products.categorySlug, filters.categorySlug));
  }
  if (filters.gender && filters.gender !== 'all') {
    conditions.push(eq(products.gender, filters.gender));
  }
  if (filters.type && filters.type !== 'all') {
    conditions.push(eq(products.type, filters.type));
  }
  if (filters.featured === 'featured') {
    conditions.push(eq(products.isFeatured, true));
  }
  if (filters.featured === 'standard') {
    conditions.push(eq(products.isFeatured, false));
  }
  if (filters.status && filters.status !== 'all') {
    conditions.push(eq(products.status, filters.status));
  }

  const parentRows = await db
    .select()
    .from(products)
    .where(and(...conditions))
    .orderBy(desc(products.createdAt), asc(products.id));

  if (parentRows.length === 0) {
    return [];
  }

  const parentIds = parentRows.map((row) => row.id);
  const variantRows = await db
    .select()
    .from(productVariants)
    .where(and(liveVariantFilter(), inArray(productVariants.productId, parentIds)))
    .orderBy(asc(productVariants.createdAt), asc(productVariants.id));

  const stockByVariant = await loadStockByVariant(
    db,
    variantRows.map((row) => row.id),
  );

  const variantsByProduct = new Map<string, typeof variantRows>();
  for (const row of variantRows) {
    const list = variantsByProduct.get(row.productId) ?? [];
    list.push(row);
    variantsByProduct.set(row.productId, list);
  }

  const query = filters.search?.toLowerCase();
  const results: ProductGroupDto[] = [];

  for (const parent of parentRows) {
    const variants = (variantsByProduct.get(parent.id) ?? []).map((row) =>
      toVariantDto(row, stockByVariant.get(row.id) ?? []),
    );

    if (query) {
      const matchParent =
        parent.name.toLowerCase().includes(query) ||
        parent.parentSlug.toLowerCase().includes(query) ||
        parent.style.toLowerCase().includes(query);
      const matchVariant = variants.some((variant) =>
        variant.colorName.toLowerCase().includes(query),
      );

      if (!matchParent && !matchVariant) {
        continue;
      }
    }

    const totalStock = variants.reduce(
      (sum, variant) =>
        sum + variant.stock.reduce((stockSum, entry) => stockSum + entry.stock, 0),
      0,
    );
    const hasLow = variants.some((variant) =>
      variant.stock.some((entry) => isLowStock(entry.stock, threshold)),
    );
    const hasOut = variants.some((variant) =>
      variant.stock.some((entry) => isOutOfStock(entry.stock)),
    );

    if (filters.stockStatus === 'out' && totalStock > 0 && !hasOut) {
      continue;
    }
    if (filters.stockStatus === 'low' && !hasLow) {
      continue;
    }
    if (filters.stockStatus === 'in_stock' && totalStock === 0) {
      continue;
    }

    results.push(toProductGroupDto(parent, variants));
  }

  return results;
}

export async function getProductGroup(
  db: AppDatabase,
  id: string,
): Promise<ProductGroupDto> {
  return loadProductGroup(db, id);
}

async function assertCategoryExists(
  tx: AppTransaction,
  categorySlug: string,
): Promise<void> {
  const [category] = await tx
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.slug, categorySlug));

  if (!category) {
    throw invalidCategory();
  }
}

async function parentSlugExists(tx: AppTransaction, slug: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: products.id })
    .from(products)
    .where(and(liveProductFilter(), eq(products.parentSlug, slug)))
    .limit(1);

  return Boolean(row);
}

async function assertParentSlugAvailable(
  tx: AppTransaction,
  slug: string,
  excludeId?: string,
): Promise<void> {
  const [row] = await tx
    .select({ id: products.id })
    .from(products)
    .where(
      and(
        liveProductFilter(),
        eq(products.parentSlug, slug),
        excludeId ? ne(products.id, excludeId) : undefined,
      ),
    );

  if (row) {
    throw slugTaken(slug);
  }
}

/** Every stored SKU, including rows of soft-deleted variants, stays reserved. */
async function loadUsedSkus(tx: AppTransaction): Promise<Set<string>> {
  const rows = await tx.select({ sku: variantStock.sku }).from(variantStock);
  return new Set(rows.map((row) => row.sku));
}

/** Variant slug = parentSlug-colorslug, suffixed -2, -3, ... when taken. */
async function takeVariantSlug(
  tx: AppTransaction,
  base: string,
  excludeId?: string,
): Promise<string> {
  const rows = await tx
    .select({ id: productVariants.id, slug: productVariants.slug })
    .from(productVariants)
    .where(liveVariantFilter());

  const taken = new Set(
    rows.filter((row) => row.id !== excludeId).map((row) => row.slug),
  );

  let slug = base;
  let suffix = 2;
  while (taken.has(slug)) {
    slug = `${base}-${suffix}`;
    suffix += 1;
  }

  return slug;
}

function variantSlugBase(productSlug: string, colorName: string, index: number): string {
  return `${productSlug}-${slugify(colorName) || `color-${index + 1}`}`;
}

interface VariantWriteContext {
  productId: string;
  productName: string;
  productSlug: string;
  isFreeDelivery: boolean;
  actorAdminId: string | null;
}

async function insertVariant(
  tx: AppTransaction,
  context: VariantWriteContext,
  variant: VariantInput,
  index: number,
  usedSkus: Set<string>,
): Promise<string> {
  const variantId = newId();
  const slug = await takeVariantSlug(
    tx,
    variantSlugBase(context.productSlug, variant.colorName, index),
  );

  await tx.insert(productVariants).values({
    id: variantId,
    productId: context.productId,
    name: `${context.productName} - ${variant.colorName}`,
    slug,
    color: variant.color,
    colorName: variant.colorName,
    basePrice: variant.basePrice,
    discount: variant.discount,
    images: variant.images,
    isFreeDelivery: context.isFreeDelivery,
  });

  for (const entry of variant.stock) {
    const sku = buildSku(context.productSlug, variant.colorName, entry.size, usedSkus);
    await adjust(tx, {
      variantId,
      size: entry.size,
      set: entry.stock,
      reason: 'product_edit',
      actor: { adminId: context.actorAdminId },
      sku,
    });
  }

  return variantId;
}

async function updateVariant(
  tx: AppTransaction,
  context: VariantWriteContext,
  current: VariantRow,
  variant: VariantInput,
  index: number,
  usedSkus: Set<string>,
): Promise<void> {
  const slug = await takeVariantSlug(
    tx,
    variantSlugBase(context.productSlug, variant.colorName, index),
    current.id,
  );

  await tx
    .update(productVariants)
    .set({
      name: `${context.productName} - ${variant.colorName}`,
      slug,
      color: variant.color,
      colorName: variant.colorName,
      basePrice: variant.basePrice,
      discount: variant.discount,
      images: variant.images,
      isFreeDelivery: context.isFreeDelivery,
      updatedAt: new Date(),
    })
    .where(eq(productVariants.id, current.id));

  const currentStock = await tx
    .select({ size: variantStock.size, stock: variantStock.stock })
    .from(variantStock)
    .where(eq(variantStock.variantId, current.id));

  const nextSizes = new Set(variant.stock.map((entry) => entry.size));
  const existingSizes = new Set(currentStock.map((entry) => entry.size));
  const loadedStock = variant.loadedStock ?? {};

  for (const entry of variant.stock) {
    if (!existingSizes.has(entry.size)) {
      // New size: the form's number is the opening stock.
      const sku = buildSku(context.productSlug, variant.colorName, entry.size, usedSkus);

      await adjust(tx, {
        variantId: current.id,
        size: entry.size,
        set: entry.stock,
        reason: 'product_edit',
        actor: { adminId: context.actorAdminId },
        sku,
      });
      continue;
    }

    // Existing size: apply only the admin's edit, as a delta from the stock
    // they loaded. An order placed since then stays applied. Without
    // loadedStock we cannot tell an edit from a stale value, so leave it alone.
    const loaded = loadedStock[entry.size];
    if (loaded === undefined) {
      continue;
    }

    const delta = entry.stock - loaded;
    if (delta === 0) {
      continue;
    }

    await adjust(tx, {
      variantId: current.id,
      size: entry.size,
      delta,
      reason: 'product_edit',
      actor: { adminId: context.actorAdminId },
    });
  }

  for (const entry of currentStock) {
    if (!nextSizes.has(entry.size)) {
      await removeSize(tx, {
        variantId: current.id,
        size: entry.size,
        reason: 'product_edit',
        actor: { adminId: context.actorAdminId },
      });
    }
  }
}

async function createProductInTx(
  tx: AppTransaction,
  input: SaveProductInput,
  actorAdminId: string | null,
): Promise<string> {
  const parentSlug = resolveParentSlug(input.name, input.parentSlug);
  await assertCategoryExists(tx, input.categorySlug);
  await assertParentSlugAvailable(tx, parentSlug);

  const productId = newId();
  await tx.insert(products).values({
    id: productId,
    name: input.name,
    description: input.description,
    parentSlug,
    categorySlug: input.categorySlug,
    gender: input.gender,
    type: input.type,
    style: input.style,
    isFeatured: input.isFeatured,
    status: input.status,
  });

  const usedSkus = await loadUsedSkus(tx);
  const context: VariantWriteContext = {
    productId,
    productName: input.name,
    productSlug: parentSlug,
    isFreeDelivery: input.isFreeDelivery,
    actorAdminId,
  };

  for (const [index, variant] of input.variants.entries()) {
    await insertVariant(tx, context, variant, index, usedSkus);
  }

  return productId;
}

export async function createProduct(
  db: AppDatabase,
  input: SaveProductInput,
  actorAdminId: string | null,
): Promise<ProductGroupDto> {
  const parentSlug = resolveParentSlug(input.name, input.parentSlug);

  try {
    return await db.transaction(async (tx) => {
      const productId = await createProductInTx(tx, input, actorAdminId);
      return loadProductGroup(tx, productId);
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw slugTaken(parentSlug);
    }
    throw error;
  }
}

/**
 * PUT is a diff: variants with an existing _id update in place, `temp-` ids
 * create rows, and omitted live variants are soft-deleted (order history keeps
 * snapshots, so there is no VARIANT_HAS_ORDERS conflict).
 */
export async function updateProduct(
  db: AppDatabase,
  id: string,
  input: SaveProductInput,
  actorAdminId: string | null,
): Promise<ProductGroupDto> {
  const parentSlug = resolveParentSlug(input.name, input.parentSlug);

  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(products)
        .where(and(eq(products.id, id), liveProductFilter()))
        .for('update');

      if (!existing) {
        throw productNotFound();
      }

      await assertCategoryExists(tx, input.categorySlug);
      await assertParentSlugAvailable(tx, parentSlug, id);

      await tx
        .update(products)
        .set({
          name: input.name,
          description: input.description,
          parentSlug,
          categorySlug: input.categorySlug,
          gender: input.gender,
          type: input.type,
          style: input.style,
          isFeatured: input.isFeatured,
          status: input.status,
          updatedAt: new Date(),
        })
        .where(eq(products.id, id));

      const existingVariants = await loadLiveVariantRows(tx, id);
      const variantsById = new Map(existingVariants.map((row) => [row.id, row]));
      const retainedIds = new Set<string>();
      const usedSkus = await loadUsedSkus(tx);
      const context: VariantWriteContext = {
        productId: id,
        productName: input.name,
        productSlug: parentSlug,
        isFreeDelivery: input.isFreeDelivery,
        actorAdminId,
      };

      for (const [index, variant] of input.variants.entries()) {
        const requestedId =
          variant._id && !variant._id.startsWith('temp-') ? variant._id : undefined;

        if (requestedId) {
          const current = variantsById.get(requestedId);
          if (!current) {
            throw variantNotFound(requestedId);
          }
          retainedIds.add(requestedId);
          await updateVariant(tx, context, current, variant, index, usedSkus);
        } else {
          await insertVariant(tx, context, variant, index, usedSkus);
        }
      }

      const omitted = existingVariants.filter((row) => !retainedIds.has(row.id));
      if (omitted.length > 0) {
        const now = new Date();
        await tx
          .update(productVariants)
          .set({ deletedAt: now, updatedAt: now })
          .where(
            inArray(
              productVariants.id,
              omitted.map((row) => row.id),
            ),
          );
      }

      return loadProductGroup(tx, id);
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw slugTaken(parentSlug);
    }
    throw error;
  }
}

async function softDeleteProduct(
  tx: AppTransaction,
  id: string,
  now: Date,
): Promise<void> {
  await tx
    .update(products)
    .set({ deletedAt: now, updatedAt: now })
    .where(eq(products.id, id));

  await tx
    .update(productVariants)
    .set({ deletedAt: now, updatedAt: now })
    .where(and(eq(productVariants.productId, id), liveVariantFilter()));
}

/** Deleting a product is always a soft delete; rows are never removed. */
export async function deleteProduct(db: AppDatabase, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.id, id), liveProductFilter()))
      .for('update');

    if (!existing) {
      throw productNotFound();
    }

    await softDeleteProduct(tx, id, new Date());
  });
}

async function uniqueCopySlug(tx: AppTransaction, base: string): Promise<string> {
  let candidate = `${base}-copy`;
  let suffix = 2;

  while (await parentSlugExists(tx, candidate)) {
    candidate = `${base}-copy-${suffix}`;
    suffix += 1;
  }

  return candidate;
}

export async function duplicateProduct(
  db: AppDatabase,
  id: string,
  actorAdminId: string | null,
): Promise<ProductGroupDto> {
  try {
    return await db.transaction(async (tx) => {
      // Lock the source so two concurrent duplicates cannot pick the same slug.
      const [source] = await tx
        .select()
        .from(products)
        .where(and(eq(products.id, id), liveProductFilter()))
        .for('update');

      if (!source) {
        throw productNotFound();
      }

      const variants = await loadProductGroup(tx, id);
      const copySlug = await uniqueCopySlug(tx, source.parentSlug);

      const input: SaveProductInput = {
        name: `${source.name} (Copy)`,
        description: source.description,
        parentSlug: copySlug,
        categorySlug: source.categorySlug,
        gender: source.gender,
        type: source.type,
        style: source.style,
        isFeatured: false,
        status: 'draft',
        isFreeDelivery: variants.variants[0]?.isFreeDelivery ?? false,
        variants: variants.variants.map((variant) => ({
          color: variant.color,
          colorName: variant.colorName,
          basePrice: variant.basePrice,
          discount: variant.discount,
          images: [...variant.images],
          stock: variant.stock.map((entry) => ({ ...entry })),
        })),
      };

      const copyId = await createProductInTx(tx, input, actorAdminId);
      return loadProductGroup(tx, copyId);
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(
        409,
        'SLUG_TAKEN',
        'A generated product or variant slug was already taken; retry the request.',
      );
    }
    throw error;
  }
}

export async function setProductFeatured(
  db: AppDatabase,
  id: string,
  isFeatured: boolean,
): Promise<void> {
  const updated = await db
    .update(products)
    .set({ isFeatured, updatedAt: new Date() })
    .where(and(eq(products.id, id), liveProductFilter()))
    .returning({ id: products.id });

  if (updated.length === 0) {
    throw productNotFound();
  }
}

export async function setProductStatus(
  db: AppDatabase,
  id: string,
  status: 'published' | 'draft' | 'archived',
): Promise<void> {
  const updated = await db
    .update(products)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(products.id, id), liveProductFilter()))
    .returning({ id: products.id });

  if (updated.length === 0) {
    throw productNotFound();
  }
}

/** POST /products/bulk: one transaction, so a failure applies no partial batch. */
export async function bulkUpdateProducts(
  db: AppDatabase,
  input: BulkUpdateInput,
): Promise<void> {
  const { ids, action } = input;

  await db.transaction(async (tx) => {
    if (action.type === 'delete') {
      const now = new Date();
      await tx
        .update(products)
        .set({ deletedAt: now, updatedAt: now })
        .where(and(inArray(products.id, ids), liveProductFilter()));
      await tx
        .update(productVariants)
        .set({ deletedAt: now, updatedAt: now })
        .where(
          and(
            inArray(productVariants.productId, ids),
            liveVariantFilter(),
          ),
        );
      return;
    }

    if (action.type === 'publish' || action.type === 'archive') {
      await tx
        .update(products)
        .set({
          status: action.type === 'publish' ? 'published' : 'archived',
          updatedAt: new Date(),
        })
        .where(and(inArray(products.id, ids), liveProductFilter()));
      return;
    }

    if (action.type === 'featured') {
      await tx
        .update(products)
        .set({ isFeatured: action.value, updatedAt: new Date() })
        .where(and(inArray(products.id, ids), liveProductFilter()));
      return;
    }

    await tx
      .update(productVariants)
      .set({ discount: action.percent, updatedAt: new Date() })
      .where(
        and(
          inArray(productVariants.productId, ids),
          liveVariantFilter(),
        ),
      );
  });
}
