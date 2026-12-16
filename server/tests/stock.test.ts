import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { categories, productVariants, products, stockMovements, variantStock } from '../src/db/schema/index.js';
import { adjust, removeSize } from '../src/services/stock.service.js';
import { createTestDatabase, truncateAllTables } from './helpers/db.js';

// Real row locks need two live connections; the default helper uses one.
const ctx = createTestDatabase({ max: 5 });

beforeEach(async () => {
  await truncateAllTables(ctx.client);

  await ctx.db.insert(categories).values({
    id: 'cat-hoodies',
    name: 'Hoodies',
    slug: 'hoodies',
    description: '',
  });
  await ctx.db.insert(products).values({
    id: 'par-1',
    name: 'Hoodie',
    parentSlug: 'hoodie',
    categorySlug: 'hoodies',
    gender: 'mens',
    type: 'Topwear',
  });
  await ctx.db.insert(productVariants).values({
    id: 'var-1',
    productId: 'par-1',
    name: 'Hoodie - Black',
    slug: 'hoodie-black',
    color: '#141416',
    colorName: 'Black',
    basePrice: 2000,
  });
});

afterAll(async () => {
  await ctx.close();
});

async function stockOf(size: string): Promise<number | undefined> {
  const [row] = await ctx.db
    .select({ stock: variantStock.stock })
    .from(variantStock)
    .where(eq(variantStock.size, size));
  return row?.stock;
}

async function ledgerTotal(size: string): Promise<number> {
  const [row] = await ctx.db
    .select({ total: sql<number>`coalesce(sum(${stockMovements.delta}), 0)::int` })
    .from(stockMovements)
    .where(eq(stockMovements.size, size));
  return row?.total ?? 0;
}

function setStock(size: string, value: number, sku: string) {
  return ctx.db.transaction((tx) =>
    adjust(tx, {
      variantId: 'var-1',
      size,
      set: value,
      reason: 'manual_adjust',
      actor: { adminId: null },
      sku,
    }),
  );
}

describe('stock.service adjust', () => {
  it('opens a row with a SKU and writes the opening movement', async () => {
    await setStock('M', 10, 'HOOD-BLK-M');

    expect(await stockOf('M')).toBe(10);
    expect(await ledgerTotal('M')).toBe(10);

    const [row] = await ctx.db
      .select({ sku: variantStock.sku })
      .from(variantStock)
      .where(eq(variantStock.size, 'M'));
    expect(row?.sku).toBe('HOOD-BLK-M');
  });

  it('applies deltas and refuses to go below zero', async () => {
    await setStock('M', 10, 'HOOD-BLK-M');

    await ctx.db.transaction((tx) =>
      adjust(tx, {
        variantId: 'var-1',
        size: 'M',
        delta: 5,
        reason: 'manual_adjust',
        actor: { adminId: null },
      }),
    );
    expect(await stockOf('M')).toBe(15);
    expect(await ledgerTotal('M')).toBe(15);

    await expect(
      ctx.db.transaction((tx) =>
        adjust(tx, {
          variantId: 'var-1',
          size: 'M',
          delta: -20,
          reason: 'manual_adjust',
          actor: { adminId: null },
        }),
      ),
    ).rejects.toMatchObject({ code: 'INSUFFICIENT_STOCK' });

    expect(await stockOf('M')).toBe(15);
  });

  it('serialises parallel deltas instead of losing one', async () => {
    await setStock('M', 0, 'HOOD-BLK-M');

    await Promise.all([
      ctx.db.transaction((tx) =>
        adjust(tx, {
          variantId: 'var-1',
          size: 'M',
          delta: 5,
          reason: 'manual_adjust',
          actor: { adminId: null },
        }),
      ),
      ctx.db.transaction((tx) =>
        adjust(tx, {
          variantId: 'var-1',
          size: 'M',
          delta: 5,
          reason: 'manual_adjust',
          actor: { adminId: null },
        }),
      ),
    ]);

    expect(await stockOf('M')).toBe(10);
    expect(await ledgerTotal('M')).toBe(10);
  });

  it('rejects an adjustment that supplies both delta and set', async () => {
    await expect(
      ctx.db.transaction((tx) =>
        adjust(tx, {
          variantId: 'var-1',
          size: 'M',
          delta: 1,
          set: 1,
          reason: 'manual_adjust',
          actor: { adminId: null },
          sku: 'HOOD-BLK-M',
        }),
      ),
    ).rejects.toMatchObject({ code: 'INVALID_STOCK_ADJUSTMENT' });
  });
});

describe('stock.service removeSize', () => {
  it('writes off the remaining units and removes the row', async () => {
    await setStock('M', 8, 'HOOD-BLK-M');

    await ctx.db.transaction((tx) =>
      removeSize(tx, {
        variantId: 'var-1',
        size: 'M',
        reason: 'product_edit',
        actor: { adminId: null },
      }),
    );

    expect(await stockOf('M')).toBeUndefined();
    expect(await ledgerTotal('M')).toBe(0);
  });
});
