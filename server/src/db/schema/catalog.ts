import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { createdAt, updatedAt } from './columns.js';
import {
  apparelTypeEnum,
  categoryStatusEnum,
  genderEnum,
  productStatusEnum,
} from './enums.js';

export const categories = pgTable(
  'categories',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    description: text('description').notNull().default(''),
    image: text('image').notNull().default(''),
    status: categoryStatusEnum('status').notNull().default('active'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index('categories_status_idx').on(table.status)],
);

/**
 * ParentType. Colors are derived from product_variants (no `total_colors`
 * column) so a variant rename/delete can never leave the parent stale.
 * Soft delete via `deleted_at`; order history keeps hard-deleted rows alive
 * because order_items reference products with RESTRICT.
 */
export const products = pgTable(
  'products',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    parentSlug: text('parent_slug').notNull(),
    categorySlug: text('category_slug')
      .notNull()
      .references(() => categories.slug, { onDelete: 'restrict', onUpdate: 'cascade' }),
    gender: genderEnum('gender').notNull(),
    type: apparelTypeEnum('type').notNull(),
    style: text('style').notNull().default(''),
    isFeatured: boolean('is_featured').notNull().default(false),
    status: productStatusEnum('status').notNull().default('draft'),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex('products_parent_slug_live_key')
      .on(table.parentSlug)
      .where(sql`${table.deletedAt} is null`),
    index('products_category_slug_status_idx').on(table.categorySlug, table.status),
    index('products_name_trgm_idx').using('gin', table.name.op('gin_trgm_ops')),
  ],
);

/**
 * ProductType. `sale_price` is a generated column so a stale sale price is
 * impossible; `discount` is part of the base row, never denormalised elsewhere.
 * Soft delete via `deleted_at`; the slug uniqueness is partial so a retired
 * product's slug can be reused by a new one.
 */
export const productVariants = pgTable(
  'product_variants',
  {
    id: text('id').primaryKey(),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    color: text('color').notNull(),
    colorName: text('color_name').notNull(),
    basePrice: integer('base_price').notNull(),
    discount: integer('discount').notNull().default(0),
    salePrice: integer('sale_price').generatedAlwaysAs(
      sql`round(base_price * (100 - discount) / 100.0)::int`,
    ),
    images: jsonb('images').$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    isFreeDelivery: boolean('is_free_delivery').notNull().default(false),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex('product_variants_slug_live_key')
      .on(table.slug)
      .where(sql`${table.deletedAt} is null`),
    index('product_variants_product_id_idx').on(table.productId),
    check('product_variants_base_price_non_negative', sql`${table.basePrice} >= 0`),
    check('product_variants_discount_range', sql`${table.discount} >= 0 AND ${table.discount} <= 100`),
  ],
);

/** Per-size stock. SKU is stored (never computed) and globally unique. */
export const variantStock = pgTable(
  'variant_stock',
  {
    variantId: text('variant_id')
      .notNull()
      .references(() => productVariants.id, { onDelete: 'cascade' }),
    size: text('size').notNull(),
    stock: integer('stock').notNull().default(0),
    sku: text('sku').notNull().unique(),
    updatedAt: updatedAt(),
  },
  (table) => [
    primaryKey({ name: 'variant_stock_pk', columns: [table.variantId, table.size] }),
    check('variant_stock_stock_non_negative', sql`${table.stock} >= 0`),
  ],
);
