import { readFile, readdir, access } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verify } from '@node-rs/argon2';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildSku, resolveSeedConfig, seedDatabase, type SeedConfig } from '../src/db/seed.js';
import { createTestDatabase, truncateAllTables } from './helpers/db.js';

const ctx = createTestDatabase();

const SEEDS_DIR = fileURLToPath(new URL('../seeds', import.meta.url));
const UPLOADS_SEED_DIR = fileURLToPath(new URL('../uploads/seed', import.meta.url));
const ASSETS_DIR = fileURLToPath(new URL('../../src/assets/images', import.meta.url));

const SEED_CONFIG: SeedConfig = {
  adminEmail: 'seed.admin@example.com',
  adminPassword: 'seed-test-password-1',
  demoUsers: false,
};

/** Only the fixture fields these tests reason about. */
interface FixtureVariant {
  stock: { size: string; stock: number }[];
}
interface FixtureOrder {
  internalNotes: string[];
  createdAt: string;
}
interface FixtureNotification {
  isRead: boolean;
}

interface Fixtures {
  categories: unknown[];
  products: unknown[];
  variants: FixtureVariant[];
  customers: unknown[];
  addresses: unknown[];
  favorites: unknown[];
  orders: FixtureOrder[];
  orderItems: unknown[];
  orderHistory: unknown[];
  coupons: unknown[];
  notifications: FixtureNotification[];
}

let fixtures: Fixtures;

/** Table names, not drizzle handles: counts are read with raw SQL. */
const COUNTED_TABLES = [
  'admins',
  'categories',
  'products',
  'product_variants',
  'variant_stock',
  'stock_movements',
  'customers',
  'addresses',
  'favorites',
  'orders',
  'order_items',
  'order_status_history',
  'order_notes',
  'coupons',
  'notifications',
  'notification_reads',
  'store_settings',
] as const;

async function readFixture<T>(name: string): Promise<T> {
  return JSON.parse(await readFile(join(SEEDS_DIR, `${name}.json`), 'utf8')) as T;
}

beforeAll(async () => {
  fixtures = {
    categories: await readFixture('categories'),
    products: await readFixture('products'),
    variants: await readFixture('variants'),
    customers: await readFixture('customers'),
    addresses: await readFixture('addresses'),
    favorites: await readFixture('favorites'),
    orders: await readFixture('orders'),
    orderItems: await readFixture('order-items'),
    orderHistory: await readFixture('order-status-history'),
    coupons: await readFixture('coupons'),
    notifications: await readFixture('notifications'),
  };
});

beforeEach(async () => {
  await truncateAllTables(ctx.client);
});

afterAll(async () => {
  await ctx.close();
});

async function rowCounts(): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};

  for (const table of COUNTED_TABLES) {
    const rows = await ctx.client.unsafe<{ n: number }[]>(
      `select count(*)::int as n from "${table}"`,
    );
    counts[table] = rows[0]?.n ?? -1;
  }

  return counts;
}

/** Row counts implied by the committed fixtures (derived tables included). */
function expectedCounts(demoUsers = false): Record<string, number> {
  const stockRows = fixtures.variants.flatMap((variant) => variant.stock);
  const nonZeroStockRows = stockRows.filter((entry) => entry.stock !== 0);

  return {
    admins: demoUsers ? 3 : 1,
    categories: fixtures.categories.length,
    products: fixtures.products.length,
    product_variants: fixtures.variants.length,
    variant_stock: stockRows.length,
    stock_movements: nonZeroStockRows.length,
    customers: fixtures.customers.length,
    addresses: fixtures.addresses.length,
    favorites: fixtures.favorites.length,
    orders: fixtures.orders.length,
    order_items: fixtures.orderItems.length,
    order_status_history: fixtures.orderHistory.length,
    order_notes: fixtures.orders.reduce((total, order) => total + order.internalNotes.length, 0),
    coupons: fixtures.coupons.length,
    notifications: fixtures.notifications.length,
    notification_reads: fixtures.notifications.filter((row) => row.isRead).length,
    store_settings: 1,
  };
}

describe('resolveSeedConfig', () => {
  it('rejects a missing admin email', () => {
    expect(() => resolveSeedConfig({ SEED_ADMIN_PASSWORD: 'long-enough-password' })).toThrow(
      /SEED_ADMIN_EMAIL is required/,
    );
  });

  it('rejects a missing password', () => {
    expect(() => resolveSeedConfig({ SEED_ADMIN_EMAIL: 'admin@example.com' })).toThrow(
      /SEED_ADMIN_PASSWORD is required/,
    );
  });

  it('rejects a password shorter than 12 characters', () => {
    expect(() =>
      resolveSeedConfig({
        SEED_ADMIN_EMAIL: 'admin@example.com',
        SEED_ADMIN_PASSWORD: 'elevenchars',
      }),
    ).toThrow(/at least 12 characters/);
  });

  it('accepts a valid pair and defaults demo users off', () => {
    expect(
      resolveSeedConfig({
        SEED_ADMIN_EMAIL: ' admin@example.com ',
        SEED_ADMIN_PASSWORD: 'twelve-chars',
      }),
    ).toEqual({
      adminEmail: 'admin@example.com',
      adminPassword: 'twelve-chars',
      demoUsers: false,
    });
  });
});

describe('buildSku', () => {
  it('builds parent-colour-size and suffixes collisions instead of failing', () => {
    const used = new Set<string>();

    expect(buildSku('heavyweight-oversized-hoodie', 'Pitch Black', 'M', used)).toBe(
      'HEAVYW-PIT-M',
    );
    expect(buildSku('heavyweight-oversized-hoodie', 'Pitch Black', 'M', used)).toBe(
      'HEAVYW-PIT-M-2',
    );
    expect(buildSku('heavyweight-oversized-hoodie', 'Pitch Black', 'M', used)).toBe(
      'HEAVYW-PIT-M-3',
    );
  });

  it('ignores punctuation and case in the source fields', () => {
    expect(buildSku('brushed-twill-boxy-overshirt', 'Onyx & Cream', 's', new Set())).toBe(
      'BRUSHE-ONY-S',
    );
  });
});

describe('seedDatabase', () => {
  it('seeds every fixture row and leaves identical counts on a second run', async () => {
    await seedDatabase(ctx.db, { config: SEED_CONFIG });

    const first = await rowCounts();
    expect(first).toEqual(expectedCounts());

    await seedDatabase(ctx.db, { config: SEED_CONFIG });

    const second = await rowCounts();
    expect(second).toEqual(first);
  });

  it('stores one unique, well-formed sku per variant/size and keeps it on re-runs', async () => {
    await seedDatabase(ctx.db, { config: SEED_CONFIG });

    const rows = await ctx.client.unsafe<{ variant_id: string; size: string; sku: string }[]>(
      'select variant_id, size, sku from variant_stock order by variant_id, size',
    );

    expect(rows).toHaveLength(fixtures.variants.flatMap((variant) => variant.stock).length);

    const skus = rows.map((row) => row.sku);
    expect(new Set(skus).size).toBe(skus.length);
    for (const sku of skus) {
      expect(sku).toMatch(/^[A-Z0-9]+-[A-Z0-9]{3}-(S|M|L|XL|XXL)$/);
    }

    await seedDatabase(ctx.db, { config: SEED_CONFIG });

    const afterRerun = await ctx.client.unsafe<{ sku: string }[]>(
      'select sku from variant_stock order by variant_id, size',
    );
    expect(afterRerun.map((row) => row.sku)).toEqual(skus);
  });

  it('writes opening stock movements that sum to the current stock per variant and size', async () => {
    await seedDatabase(ctx.db, { config: SEED_CONFIG });

    const [mismatches] = await ctx.client.unsafe<{ n: number }[]>(`
      select count(*)::int as n
      from variant_stock vs
      left join (
        select variant_id, size, sum(delta)::int as total
        from stock_movements
        group by variant_id, size
      ) movements on movements.variant_id = vs.variant_id and movements.size = vs.size
      where coalesce(movements.total, 0) <> vs.stock
    `);
    expect(mismatches?.n).toBe(0);

    const [badMovements] = await ctx.client.unsafe<{ n: number }[]>(
      "select count(*)::int as n from stock_movements where reason <> 'seed' or delta = 0",
    );
    expect(badMovements?.n).toBe(0);

    const [openRows] = await ctx.client.unsafe<{ n: number }[]>(
      'select count(*)::int as n from variant_stock where stock <> 0',
    );
    const [movementRows] = await ctx.client.unsafe<{ n: number }[]>(
      'select count(*)::int as n from stock_movements',
    );
    expect(movementRows?.n).toBe(openRows?.n);
  });

  it('copies the mock photography into uploads/seed and rewrites those URLs', async () => {
    await seedDatabase(ctx.db, { config: SEED_CONFIG });

    const assetFiles = await readdir(ASSETS_DIR);
    for (const file of assetFiles) {
      await expect(access(join(UPLOADS_SEED_DIR, file))).resolves.toBeUndefined();
    }

    const urls = await ctx.client.unsafe<{ url: string }[]>(
      'select jsonb_array_elements_text(images) as url from product_variants',
    );
    const categoryImages = await ctx.client.unsafe<{ image: string }[]>(
      'select image from categories',
    );
    const allImages = [...urls.map((row) => row.url), ...categoryImages.map((row) => row.image)];

    expect(allImages.some((url) => url.startsWith('/uploads/seed/'))).toBe(true);
    // Generated SVG swatches are data URIs and stay untouched.
    expect(allImages.some((url) => url.startsWith('data:image/svg+xml'))).toBe(true);
    expect(allImages.filter((url) => url.startsWith('/src/assets/'))).toEqual([]);
  });

  it('hashes the admin password with argon2id and creates no demo users by default', async () => {
    await seedDatabase(ctx.db, { config: SEED_CONFIG });

    const admins = await ctx.client.unsafe<
      { id: string; email: string; role: string; password_hash: string }[]
    >('select id, email, role, password_hash from admins');

    expect(admins).toHaveLength(1);
    const admin = admins[0];
    expect(admin?.email).toBe(SEED_CONFIG.adminEmail);
    expect(admin?.role).toBe('super_admin');
    expect(admin?.password_hash.startsWith('$argon2id$')).toBe(true);
    await expect(verify(admin?.password_hash ?? '', SEED_CONFIG.adminPassword)).resolves.toBe(true);
    await expect(verify(admin?.password_hash ?? '', 'wrong-password')).resolves.toBe(false);
  });

  it('adds a manager and a staff user only when SEED_DEMO_USERS is on', async () => {
    await seedDatabase(ctx.db, { config: { ...SEED_CONFIG, demoUsers: true } });

    const roles = await ctx.client.unsafe<{ role: string }[]>('select role from admins order by id');
    expect(roles.map((row) => row.role)).toEqual(['super_admin', 'manager', 'staff']);
    expect(await rowCounts()).toEqual(expectedCounts(true));
  });

  it('shifts every timestamp by one offset so the newest order is now', async () => {
    const now = new Date('2027-01-15T12:00:00.000Z');
    await seedDatabase(ctx.db, { config: SEED_CONFIG, shiftToNow: true, now });

    const [latest] = await ctx.client.unsafe<{ latest: Date | string }[]>(
      'select max(created_at) as latest from orders',
    );
    expect(new Date(latest?.latest ?? 0).getTime()).toBe(now.getTime());

    // Only the offset moves: the fixture's internal spacing stays identical.
    const fixtureTimes = fixtures.orders.map((order) => Date.parse(order.createdAt));
    const fixtureSpanMs = Math.max(...fixtureTimes) - Math.min(...fixtureTimes);
    const [span] = await ctx.client.unsafe<{ ms: number }[]>(`
      select extract(epoch from (max(created_at) - min(created_at))) * 1000 as ms
      from orders
    `);
    expect(Math.round(span?.ms ?? -1)).toBe(fixtureSpanMs);
  });
});
