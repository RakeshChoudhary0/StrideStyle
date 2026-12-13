import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  addresses,
  categories,
  coupons,
  customers,
  orderItems,
  orders,
  productVariants,
  products,
  storeSettings,
  variantStock,
} from '../src/db/schema/index.js';
import { createTestDatabase, truncateAllTables } from './helpers/db.js';

const ctx = createTestDatabase();

/**
 * Drizzle wraps driver errors in DrizzleQueryError with the PostgresError as
 * `cause`, so unwrap before asserting SQLSTATE.
 */
function postgresErrorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) {
    return undefined;
  }

  const cause = (error as { cause?: unknown }).cause;
  const source = typeof cause === 'object' && cause !== null ? cause : error;

  const code = (source as { code?: unknown }).code;
  return typeof code === 'string' ? code : undefined;
}

async function expectPostgresError(run: Promise<unknown>, code: string): Promise<void> {
  try {
    await run;
  } catch (error) {
    expect(postgresErrorCode(error)).toBe(code);
    return;
  }

  throw new Error(`Expected the database to reject the query with SQLSTATE ${code}.`);
}

beforeEach(async () => {
  await truncateAllTables(ctx.client);
});

afterAll(async () => {
  await ctx.close();
});

/** Minimal catalog used by the constraint tests below. */
async function seedCatalog(): Promise<void> {
  await ctx.db.insert(categories).values({
    id: 'cat-1',
    name: 'Hoodies & Sweatshirts',
    slug: 'hoodies',
  });

  await ctx.db.insert(products).values({
    id: 'par-1',
    name: 'Heavyweight Oversized Hoodie',
    parentSlug: 'heavyweight-oversized-hoodie',
    categorySlug: 'hoodies',
    gender: 'mens',
    type: 'Topwear',
  });

  await ctx.db.insert(productVariants).values({
    id: 'var-1-1',
    productId: 'par-1',
    name: 'Heavyweight Oversized Hoodie - Pitch Black',
    slug: 'heavyweight-oversized-hoodie-pitch-black',
    color: '#141416',
    colorName: 'Pitch Black',
    basePrice: 2999,
    discount: 20,
  });
}

async function seedOrder(): Promise<void> {
  await ctx.db.insert(customers).values({
    id: 'cust-1',
    name: 'Aarav Sharma',
    phone: '+919820012345',
    email: 'aarav.sharma@example.com',
  });

  await ctx.db.insert(addresses).values({
    id: 'addr-1',
    userId: 'cust-1',
    fullName: 'Aarav Sharma',
    addressLine1: '12 Pali Hill Road',
    city: 'Mumbai',
    state: 'Maharashtra',
    pincode: '400050',
    phone: '+919820012345',
  });

  await ctx.db.insert(orders).values({
    id: 'SS-2401',
    userId: 'cust-1',
    subtotal: 2399,
    deliveryFee: 0,
    totalAmount: 2399,
    paymentMethod: 'upi',
    shippingAddressId: 'addr-1',
  });

  await ctx.db.insert(orderItems).values({
    id: 'oi-1',
    orderId: 'SS-2401',
    productId: 'par-1',
    variantId: 'var-1-1',
    productName: 'Heavyweight Oversized Hoodie',
    colorName: 'Pitch Black',
    size: 'M',
    quantity: 1,
    price: 2399,
  });
}

describe('schema constraints', () => {
  it('rejects negative stock', async () => {
    await seedCatalog();

    await expectPostgresError(
      ctx.db.insert(variantStock).values({
        variantId: 'var-1-1',
        size: 'L',
        stock: -1,
        sku: 'STR-HOO-PBL-L',
      }),
      '23514',
    );
  });

  it('rejects two coupon codes that differ only by case', async () => {
    const validFrom = new Date('2026-01-01T00:00:00Z');
    const validUntil = new Date('2026-12-31T23:59:59Z');

    await ctx.db.insert(coupons).values({
      id: 'coup-1',
      code: 'STRIDE15',
      type: 'percent',
      value: 15,
      validFrom,
      validUntil,
    });

    await expectPostgresError(
      ctx.db.insert(coupons).values({
        id: 'coup-2',
        code: 'stride15',
        type: 'percent',
        value: 15,
        validFrom,
        validUntil,
      }),
      '23505',
    );
  });

  it('rejects deleting a product referenced by an order item', async () => {
    await seedCatalog();
    await seedOrder();

    // RESTRICT raises SQLSTATE 23001 (restrict_violation), not 23503.
    await expectPostgresError(
      ctx.db.delete(products).where(eq(products.id, 'par-1')),
      '23001',
    );
  });

  it('rejects a store_settings row with an id other than 1', async () => {
    await expectPostgresError(
      ctx.db.insert(storeSettings).values({
        id: 2,
        storeName: 'StrideStyle',
        contactEmail: 'support@stridestyle.in',
        contactPhone: '+912248903210',
      }),
      '23514',
    );
  });

  it('derives sale_price from base_price and discount', async () => {
    await seedCatalog();

    const [variant] = await ctx.db
      .select({ salePrice: productVariants.salePrice })
      .from(productVariants)
      .where(eq(productVariants.id, 'var-1-1'));

    // ROUND(2999 * (100 - 20) / 100.0) = 2399
    expect(variant?.salePrice).toBe(2399);
  });
});

describe('slug uniqueness for soft-deleted catalog rows', () => {
  async function insertProduct(id: string, parentSlug: string): Promise<void> {
    await ctx.db.insert(products).values({
      id,
      name: `Product ${id}`,
      parentSlug,
      categorySlug: 'hoodies',
      gender: 'unisex',
      type: 'Topwear',
    });
  }

  async function softDeleteProduct(id: string): Promise<void> {
    await ctx.db
      .update(products)
      .set({ deletedAt: new Date('2026-12-01T00:00:00Z') })
      .where(eq(products.id, id));
  }

  it('lets a live product reuse the slug of a soft-deleted product', async () => {
    await ctx.db.insert(categories).values({ id: 'cat-1', name: 'Hoodies', slug: 'hoodies' });
    await insertProduct('par-1', 'heavyweight-oversized-hoodie');
    await softDeleteProduct('par-1');

    await insertProduct('par-2', 'heavyweight-oversized-hoodie');

    const rows = await ctx.db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.parentSlug, 'heavyweight-oversized-hoodie'));

    expect(rows).toHaveLength(2);
  });

  it('rejects two live products sharing a slug', async () => {
    await ctx.db.insert(categories).values({ id: 'cat-1', name: 'Hoodies', slug: 'hoodies' });
    await insertProduct('par-1', 'heavyweight-oversized-hoodie');

    await expectPostgresError(insertProduct('par-2', 'heavyweight-oversized-hoodie'), '23505');
  });

  it('lets a live variant reuse the slug of a soft-deleted variant', async () => {
    await seedCatalog();
    await ctx.db
      .update(productVariants)
      .set({ deletedAt: new Date('2026-12-01T00:00:00Z') })
      .where(eq(productVariants.id, 'var-1-1'));

    await insertProduct('par-2', 'heavyweight-oversized-hoodie-restock');
    await ctx.db.insert(productVariants).values({
      id: 'var-2-1',
      productId: 'par-2',
      name: 'Heavyweight Oversized Hoodie - Pitch Black',
      slug: 'heavyweight-oversized-hoodie-pitch-black',
      color: '#141416',
      colorName: 'Pitch Black',
      basePrice: 2999,
      discount: 20,
    });

    const rows = await ctx.db
      .select({ id: productVariants.id })
      .from(productVariants)
      .where(eq(productVariants.slug, 'heavyweight-oversized-hoodie-pitch-black'));

    expect(rows).toHaveLength(2);
  });
});
