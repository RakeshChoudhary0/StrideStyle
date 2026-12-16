import { and, eq, sql } from 'drizzle-orm';import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import type { Env } from '../src/config/env.js';
import {
  addresses,
  categories,
  customers,
  orderItems,
  orders,
  productVariants,
  products,
  stockMovements,
  storeSettings,
  variantStock,
} from '../src/db/schema/index.js';
import { createTestDatabase, truncateAllTables } from './helpers/db.js';
import { adjust } from '../src/services/stock.service.js';
import {
  CSRF_HEADERS,
  insertAdmin,
  loginCookie,
  type TestAdmin,
} from './helpers/auth.js';

const testEnv: Env = {
  NODE_ENV: 'test',
  PORT: 4000,
  DATABASE_URL: 'postgres://stride:stride@localhost:5432/stride',
  SESSION_SECRET: 'test-session-secret-with-at-least-32-characters',
  CORS_ORIGIN: ['http://localhost:3000'],
  FRONTEND_URL: 'https://admin.stride.style',
  COOKIE_SECURE: false,
  UPLOAD_DRIVER: 'local',
  LOG_LEVEL: 'silent',
  SEED_DEMO_USERS: false,
};

// Several tests issue parallel requests, so the pool needs more than one
// connection; otherwise the test itself serialises at the pool.
const ctx = createTestDatabase({ max: 5 });
let app: FastifyInstance;
let manager: TestAdmin;
let staff: TestAdmin;

beforeAll(async () => {
  app = await buildApp({
    env: testEnv,
    db: ctx.db,
    dbHealthCheck: async () => ({ up: true }),
  });
});

beforeEach(async () => {
  await truncateAllTables(ctx.client);
  manager = await insertAdmin(ctx.db, 'manager');
  staff = await insertAdmin(ctx.db, 'staff');

  await ctx.db.insert(storeSettings).values({
    id: 1,
    storeName: 'StrideStyle',
    contactEmail: 'store@example.com',
    contactPhone: '+919820012345',
    lowStockThreshold: 5,
  });

  await ctx.db.insert(categories).values([
    {
      id: 'cat-hoodies',
      name: 'Hoodies',
      slug: 'hoodies',
      description: 'Fleece.',
    },
    {
      id: 'cat-tees',
      name: 'Tees',
      slug: 'tshirts',
      description: 'Cotton.',
    },
  ]);
});

afterAll(async () => {
  await app.close();
  await ctx.close();
});

interface VariantPayload {
  _id?: string;
  color: string;
  colorName: string;
  basePrice: number;
  discount: number;
  images: string[];
  stock: { size: string; stock: number }[];
}

function makeVariant(overrides: Partial<VariantPayload> = {}): VariantPayload {
  return {
    color: '#141416',
    colorName: 'Pitch Black',
    basePrice: 2999,
    discount: 20,
    images: ['/uploads/seed/hoodie.jpg'],
    stock: [
      { size: 'M', stock: 10 },
      { size: 'L', stock: 5 },
    ],
    ...overrides,
  };
}

function makePayload(overrides: Record<string, unknown> = {}) {
  return {
    name: 'Heavyweight Hoodie',
    description: 'A heavyweight French terry hoodie.',
    parentSlug: 'heavyweight-hoodie',
    categorySlug: 'hoodies',
    gender: 'mens',
    type: 'Topwear',
    style: 'Oversized',
    isFeatured: false,
    status: 'published',
    isFreeDelivery: true,
    variants: [makeVariant()],
    ...overrides,
  };
}

function createProduct(cookie: string, payload: Record<string, unknown>) {
  return app.inject({
    method: 'POST',
    url: '/api/v1/products',
    headers: { ...CSRF_HEADERS, cookie },
    payload,
  });
}

function updateProduct(cookie: string, id: string, payload: Record<string, unknown>) {
  return app.inject({
    method: 'PUT',
    url: `/api/v1/products/${id}`,
    headers: { ...CSRF_HEADERS, cookie },
    payload,
  });
}

function getProducts(cookie: string, query = '') {
  return app.inject({
    method: 'GET',
    url: `/api/v1/products${query}`,
    headers: { cookie },
  });
}

function getProduct(cookie: string, id: string) {
  return app.inject({
    method: 'GET',
    url: `/api/v1/products/${id}`,
    headers: { cookie },
  });
}

describe('POST /api/v1/products', () => {
  it('derives salePrice, sizes and totalColors server-side', async () => {
    const cookie = await loginCookie(app, manager);

    const response = await createProduct(
      cookie,
      makePayload({
        // Client-supplied derived values must be ignored.
        totalColors: [{ colorName: 'Fake', hex: '#000000', productSlug: 'fake' }],
        variants: [
          {
            ...makeVariant(),
            salePrice: 1,
            sizes: ['XXL'],
          },
        ],
      }),
    );

    expect(response.statusCode).toBe(201);
    const body = response.json();

    expect(body.parent.totalColors).toEqual([
      {
        colorName: 'Pitch Black',
        hex: '#141416',
        productSlug: 'heavyweight-hoodie-pitch-black',
      },
    ]);
    expect(body.variants[0]).toMatchObject({
      _id: expect.any(String),
      salePrice: 2399,
      basePrice: 2999,
      discount: 20,
      sizes: ['M', 'L'],
      stock: [
        { size: 'M', stock: 10 },
        { size: 'L', stock: 5 },
      ],
    });

    const stockRows = await ctx.db
      .select({ size: variantStock.size, sku: variantStock.sku })
      .from(variantStock)
      .where(eq(variantStock.variantId, body.variants[0]._id));

    expect(stockRows).toEqual([
      { size: 'M', sku: 'HEAVYW-PIT-M' },
      { size: 'L', sku: 'HEAVYW-PIT-L' },
    ]);
  });

  it('suffixes variant slugs when the generated slug is taken', async () => {
    const cookie = await loginCookie(app, manager);

    await createProduct(
      cookie,
      makePayload({
        name: 'Foo',
        parentSlug: 'foo',
        variants: [makeVariant({ colorName: 'Bar Baz' })],
      }),
    );

    const second = await createProduct(
      cookie,
      makePayload({
        name: 'Foo Bar',
        parentSlug: 'foo-bar',
        variants: [makeVariant({ colorName: 'Baz' })],
      }),
    );

    expect(second.statusCode).toBe(201);
    expect(second.json().variants[0].slug).toBe('foo-bar-baz-2');
  });

  it('rejects a live parent slug with 409 SLUG_TAKEN', async () => {
    const cookie = await loginCookie(app, manager);

    expect((await createProduct(cookie, makePayload())).statusCode).toBe(201);
    const duplicate = await createProduct(cookie, makePayload());

    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.json().error.code).toBe('SLUG_TAKEN');
  });

  it('lets a soft-deleted product free its parent slug', async () => {
    const cookie = await loginCookie(app, manager);

    const first = await createProduct(cookie, makePayload({ parentSlug: 'reuse-me' }));
    expect(first.statusCode).toBe(201);

    const removed = await app.inject({
      method: 'DELETE',
      url: `/api/v1/products/${first.json().parent._id}`,
      headers: { ...CSRF_HEADERS, cookie },
    });
    expect(removed.statusCode).toBe(204);

    const second = await createProduct(cookie, makePayload({ parentSlug: 'reuse-me' }));
    expect(second.statusCode).toBe(201);
  });

  it('returns 403 for staff writes', async () => {
    const cookie = await loginCookie(app, staff);
    const response = await createProduct(cookie, makePayload());

    expect(response.statusCode).toBe(403);
    expect(response.json().error.code).toBe('FORBIDDEN');
  });
});

describe('GET /api/v1/products', () => {
  async function seedTwoProducts(): Promise<{ p1: string; p2: string }> {
    const cookie = await loginCookie(app, manager);

    const p1 = await createProduct(
      cookie,
      makePayload({
        name: 'Alpha Hoodie',
        parentSlug: 'alpha',
        categorySlug: 'hoodies',
        gender: 'mens',
        type: 'Topwear',
        isFeatured: true,
        status: 'published',
        variants: [makeVariant({ stock: [{ size: 'M', stock: 3 }, { size: 'L', stock: 10 }] })],
      }),
    );
    const p2 = await createProduct(
      cookie,
      makePayload({
        name: 'Beta Tee',
        parentSlug: 'beta',
        categorySlug: 'tshirts',
        gender: 'womens',
        type: 'Bottomwear',
        isFeatured: false,
        status: 'draft',
        variants: [
          makeVariant({
            colorName: 'Sand',
            color: '#D8CFC0',
            stock: [{ size: 'M', stock: 0 }, { size: 'L', stock: 0 }],
          }),
        ],
      }),
    );

    return { p1: p1.json().parent._id, p2: p2.json().parent._id };
  }

  it('reproduces the dashboard filter semantics', async () => {
    const { p1, p2 } = await seedTwoProducts();
    const cookie = await loginCookie(app, staff);

    const ids = (response: { json(): unknown[] }) =>
      response.json().map((group) => (group as { parent: { _id: string } }).parent._id);

    expect(ids(await getProducts(cookie, '?search=pitch'))).toEqual([p1]);
    expect(ids(await getProducts(cookie, '?search=beta'))).toEqual([p2]);
    expect(ids(await getProducts(cookie, '?categorySlug=hoodies'))).toEqual([p1]);
    expect(ids(await getProducts(cookie, '?gender=womens'))).toEqual([p2]);
    expect(ids(await getProducts(cookie, '?type=Bottomwear'))).toEqual([p2]);
    expect(ids(await getProducts(cookie, '?featured=featured'))).toEqual([p1]);
    expect(ids(await getProducts(cookie, '?featured=standard'))).toEqual([p2]);
    expect(ids(await getProducts(cookie, '?status=draft'))).toEqual([p2]);
    expect(ids(await getProducts(cookie, '?stockStatus=low'))).toEqual([p1]);
    expect(ids(await getProducts(cookie, '?stockStatus=out'))).toEqual([p2]);
    expect(ids(await getProducts(cookie, '?stockStatus=in_stock'))).toEqual([p1]);

    // createdAt desc.
    expect(ids(await getProducts(cookie))).toEqual([p2, p1]);
  });

  it('never returns soft-deleted variants', async () => {
    const cookie = await loginCookie(app, manager);
    const created = await createProduct(
      cookie,
      makePayload({
        variants: [
          makeVariant({ colorName: 'Pitch Black' }),
          makeVariant({ colorName: 'Off White', color: '#EAE6DF' }),
        ],
      }),
    );

    const body = created.json();
    const white = body.variants.find(
      (variant: { colorName: string }) => variant.colorName === 'Off White',
    );

    await ctx.db
      .update(productVariants)
      .set({ deletedAt: new Date() })
      .where(eq(productVariants.id, white._id));

    const list = await getProducts(cookie);
    expect(list.statusCode).toBe(200);
    expect(list.json()[0].variants).toHaveLength(1);
    expect(list.json()[0].parent.totalColors).toHaveLength(1);

    const detail = await getProduct(cookie, body.parent._id);
    expect(detail.json().variants.map((variant: { colorName: string }) => variant.colorName)).toEqual([
      'Pitch Black',
    ]);

    // Counts only count live products, not variants, so the parent still counts.
    const categoriesResponse = await app.inject({
      method: 'GET',
      url: '/api/v1/categories',
      headers: { cookie },
    });
    expect(categoriesResponse.json()[0].productCount).toBe(1);
  });
});

describe('GET /api/v1/products/:id', () => {
  it('returns 404 PRODUCT_NOT_FOUND for missing and soft-deleted products', async () => {
    const cookie = await loginCookie(app, manager);

    const missing = await getProduct(cookie, 'does-not-exist');
    expect(missing.statusCode).toBe(404);
    expect(missing.json().error.code).toBe('PRODUCT_NOT_FOUND');

    const created = await createProduct(cookie, makePayload());
    const id = created.json().parent._id;

    await app.inject({
      method: 'DELETE',
      url: `/api/v1/products/${id}`,
      headers: { ...CSRF_HEADERS, cookie },
    });

    const gone = await getProduct(cookie, id);
    expect(gone.statusCode).toBe(404);
    expect(gone.json().error.code).toBe('PRODUCT_NOT_FOUND');
  });
});

describe('PUT /api/v1/products/:id', () => {
  it('diffs variants: updates in place, creates temp ids, soft-deletes omissions', async () => {
    const cookie = await loginCookie(app, manager);
    const created = await createProduct(
      cookie,
      makePayload({
        variants: [
          makeVariant({ colorName: 'Pitch Black' }),
          makeVariant({ colorName: 'Off White', color: '#EAE6DF', stock: [{ size: 'M', stock: 4 }] }),
        ],
      }),
    );

    const body = created.json();
    const black = body.variants.find(
      (variant: { colorName: string }) => variant.colorName === 'Pitch Black',
    );
    const white = body.variants.find(
      (variant: { colorName: string }) => variant.colorName === 'Off White',
    );

    // The omitted White variant was ordered. Order history keeps snapshots, so
    // the PUT must still soft-delete it instead of returning VARIANT_HAS_ORDERS.
    await ctx.db.insert(customers).values({
      id: 'cust-1',
      name: 'Aarav Sharma',
      phone: '+919820012345',
      email: 'aarav@example.com',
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
      id: 'SS-1',
      userId: 'cust-1',
      subtotal: 2399,
      totalAmount: 2399,
      paymentMethod: 'upi',
      shippingAddressId: 'addr-1',
    });
    await ctx.db.insert(orderItems).values({
      id: 'oi-1',
      orderId: 'SS-1',
      productId: body.parent._id,
      variantId: white._id,
      productName: body.parent.name,
      colorName: 'Off White',
      size: 'M',
      quantity: 1,
      price: 2399,
    });

    const response = await updateProduct(cookie, body.parent._id, {
      ...makePayload(),
      variants: [
        {
          _id: black._id,
          color: black.color,
          colorName: 'Pitch Black',
          basePrice: black.basePrice,
          discount: black.discount,
          images: black.images,
          stock: [
            { size: 'M', stock: 7 },
            { size: 'L', stock: 5 },
            { size: 'XL', stock: 2 },
          ],
          loadedStock: { M: 10, L: 5 },
        },
        {
          _id: `temp-${Date.now()}`,
          color: '#6B7280',
          colorName: 'Ash Grey',
          basePrice: 2799,
          discount: 10,
          images: ['/uploads/seed/grey.jpg'],
          stock: [{ size: 'M', stock: 4 }],
        },
      ],
    });

    expect(response.statusCode).toBe(200);
    const updated = response.json();

    expect(updated.variants).toHaveLength(2);
    expect(updated.variants[0]._id).toBe(black._id);
    expect(updated.variants[0].stock).toEqual([
      { size: 'M', stock: 7 },
      { size: 'L', stock: 5 },
      { size: 'XL', stock: 2 },
    ]);
    expect(updated.variants[1]._id).not.toContain('temp-');
    expect(updated.variants[1].colorName).toBe('Ash Grey');
    expect(updated.parent.totalColors).toHaveLength(2);

    const [whiteRow] = await ctx.db
      .select({ deletedAt: productVariants.deletedAt })
      .from(productVariants)
      .where(eq(productVariants.id, white._id));
    expect(whiteRow?.deletedAt).not.toBeNull();

    // The stock ledger records the real delta for the edited size.
    const [movement] = await ctx.db
      .select({ total: sql<number>`coalesce(sum(${stockMovements.delta}), 0)::int` })
      .from(stockMovements)
      .where(
        and(
          eq(stockMovements.variantId, black._id),
          eq(stockMovements.size, 'M'),
        ),
      );
    expect(movement?.total).toBe(7);

    // Removed White stock rows survive for history but are not read back.
    const whiteStock = await ctx.db
      .select()
      .from(variantStock)
      .where(eq(variantStock.variantId, white._id));
    expect(whiteStock).toHaveLength(1);
  });

  it('returns 404 when the product or a variant id does not exist', async () => {
    const cookie = await loginCookie(app, manager);

    const missing = await updateProduct(cookie, 'missing', makePayload());
    expect(missing.statusCode).toBe(404);
    expect(missing.json().error.code).toBe('PRODUCT_NOT_FOUND');

    const created = await createProduct(cookie, makePayload());
    const response = await updateProduct(cookie, created.json().parent._id, {
      ...makePayload(),
      variants: [
        {
          _id: 'not-a-variant',
          ...makeVariant(),
        },
      ],
    });

    expect(response.statusCode).toBe(404);
    expect(response.json().error.code).toBe('VARIANT_NOT_FOUND');
  });

  it('keeps an order placed while the form was open when only the price changed', async () => {
    const cookie = await loginCookie(app, manager);
    const created = await createProduct(cookie, makePayload());
    const body = created.json();
    const variant = body.variants[0];

    // The form was loaded with M = 10, then an order took 3 units.
    await ctx.db.transaction((tx) =>
      adjust(tx, {
        variantId: variant._id,
        size: 'M',
        delta: -3,
        reason: 'order_placed',
        actor: { adminId: null },
      }),
    );

    const response = await updateProduct(cookie, body.parent._id, {
      ...makePayload({
        variants: [
          {
            _id: variant._id,
            color: variant.color,
            colorName: variant.colorName,
            // Price-only edit; the stock fields still show the loaded 10.
            basePrice: 3199,
            discount: variant.discount,
            images: variant.images,
            stock: [
              { size: 'M', stock: 10 },
              { size: 'L', stock: 5 },
            ],
            loadedStock: { M: 10, L: 5 },
          },
        ],
      }),
    });

    expect(response.statusCode).toBe(200);
    const updated = response.json();
    expect(updated.variants[0].basePrice).toBe(3199);
    expect(updated.variants[0].stock).toEqual([
      { size: 'M', stock: 7 },
      { size: 'L', stock: 5 },
    ]);

    const [movement] = await ctx.db
      .select({ total: sql<number>`coalesce(sum(${stockMovements.delta}), 0)::int` })
      .from(stockMovements)
      .where(
        and(eq(stockMovements.variantId, variant._id), eq(stockMovements.size, 'M')),
      );
    // No product_edit movement: the stale 10 was not written back.
    expect(movement?.total).toBe(7);
  });

  it('applies the admin edit as a delta on top of a concurrent order', async () => {
    const cookie = await loginCookie(app, manager);
    const created = await createProduct(cookie, makePayload());
    const body = created.json();
    const variant = body.variants[0];

    await ctx.db.transaction((tx) =>
      adjust(tx, {
        variantId: variant._id,
        size: 'M',
        delta: -3,
        reason: 'order_placed',
        actor: { adminId: null },
      }),
    );

    const response = await updateProduct(cookie, body.parent._id, {
      ...makePayload({
        variants: [
          {
            _id: variant._id,
            color: variant.color,
            colorName: variant.colorName,
            basePrice: variant.basePrice,
            discount: variant.discount,
            images: variant.images,
            // Admin adds 2 units to what they saw (10 -> 12).
            stock: [
              { size: 'M', stock: 12 },
              { size: 'L', stock: 5 },
            ],
            loadedStock: { M: 10, L: 5 },
          },
        ],
      }),
    });

    expect(response.statusCode).toBe(200);
    expect(
      response.json().variants[0].stock.find(
        (entry: { size: string }) => entry.size === 'M',
      ),
    ).toEqual({ size: 'M', stock: 9 });
  });

  it('leaves a size untouched when loadedStock is missing', async () => {
    const cookie = await loginCookie(app, manager);
    const created = await createProduct(cookie, makePayload());
    const body = created.json();
    const variant = body.variants[0];

    await ctx.db.transaction((tx) =>
      adjust(tx, {
        variantId: variant._id,
        size: 'M',
        delta: -3,
        reason: 'order_placed',
        actor: { adminId: null },
      }),
    );

    const response = await updateProduct(cookie, body.parent._id, {
      ...makePayload({
        variants: [
          {
            _id: variant._id,
            color: variant.color,
            colorName: variant.colorName,
            basePrice: variant.basePrice,
            discount: variant.discount,
            images: variant.images,
            stock: [{ size: 'M', stock: 20 }],
          },
        ],
      }),
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().variants[0].stock).toEqual([{ size: 'M', stock: 7 }]);
  });

  it('opens a brand-new size with the submitted stock', async () => {
    const cookie = await loginCookie(app, manager);
    const created = await createProduct(cookie, makePayload());
    const body = created.json();
    const variant = body.variants[0];

    const response = await updateProduct(cookie, body.parent._id, {
      ...makePayload({
        variants: [
          {
            _id: variant._id,
            color: variant.color,
            colorName: variant.colorName,
            basePrice: variant.basePrice,
            discount: variant.discount,
            images: variant.images,
            stock: [
              { size: 'M', stock: 10 },
              { size: 'L', stock: 5 },
              { size: 'XL', stock: 2 },
            ],
            // XL was not on the form when it loaded.
            loadedStock: { M: 10, L: 5 },
          },
        ],
      }),
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().variants[0].stock).toEqual([
      { size: 'M', stock: 10 },
      { size: 'L', stock: 5 },
      { size: 'XL', stock: 2 },
    ]);
  });

  it('returns 409 INSUFFICIENT_STOCK when the edit drives stock negative', async () => {
    const cookie = await loginCookie(app, manager);
    const created = await createProduct(cookie, makePayload());
    const body = created.json();
    const variant = body.variants[0];

    // An order took 3, so only 7 remain, but the form loaded 10 and asks for 0.
    await ctx.db.transaction((tx) =>
      adjust(tx, {
        variantId: variant._id,
        size: 'M',
        delta: -3,
        reason: 'order_placed',
        actor: { adminId: null },
      }),
    );

    const response = await updateProduct(cookie, body.parent._id, {
      ...makePayload({
        variants: [
          {
            _id: variant._id,
            color: variant.color,
            colorName: variant.colorName,
            basePrice: variant.basePrice,
            discount: variant.discount,
            images: variant.images,
            stock: [{ size: 'M', stock: 0 }],
            loadedStock: { M: 10 },
          },
        ],
      }),
    });

    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe('INSUFFICIENT_STOCK');

    const final = await getProduct(cookie, body.parent._id);
    expect(
      final.json().variants[0].stock.find(
        (entry: { size: string }) => entry.size === 'M',
      ),
    ).toEqual({ size: 'M', stock: 7 });
  });

  it('serialises two parallel stock edits without losing the ledger', async () => {
    const cookie = await loginCookie(app, manager);
    const created = await createProduct(cookie, makePayload());
    const body = created.json();
    const variantId = body.variants[0]._id;

    const payloadFor = (stock: number) => ({
      ...makePayload(),
      variants: [
        {
          _id: variantId,
          color: body.variants[0].color,
          colorName: body.variants[0].colorName,
          basePrice: body.variants[0].basePrice,
          discount: body.variants[0].discount,
          images: body.variants[0].images,
          stock: [{ size: 'M', stock }],
          loadedStock: { M: 10 },
        },
      ],
    });

    const [first, second] = await Promise.all([
      updateProduct(cookie, body.parent._id, payloadFor(20)),
      updateProduct(cookie, body.parent._id, payloadFor(50)),
    ]);

    expect(first.statusCode).toBe(200);
    expect(second.statusCode).toBe(200);

    const final = await getProduct(cookie, body.parent._id);
    const finalStock = final.json().variants[0].stock.find(
      (entry: { size: string }) => entry.size === 'M',
    ).stock;

    // Both edits are deltas from the loaded 10 (+10 and +40). Serialised they
    // must both land: 10 + 10 + 40, whichever request wins the lock first.
    expect(finalStock).toBe(60);

    const [ledger] = await ctx.db
      .select({ total: sql<number>`coalesce(sum(${stockMovements.delta}), 0)::int` })
      .from(stockMovements)
      .where(
        and(
          eq(stockMovements.variantId, variantId),
          eq(stockMovements.size, 'M'),
        ),
      );

    // 10 opening + every serialised edit = the value still on the row.
    expect(ledger?.total).toBe(finalStock);
  });
});

describe('POST /api/v1/products/:id/duplicate', () => {
  it('duplicates twice with -copy and -copy-2, as drafts', async () => {
    const cookie = await loginCookie(app, manager);
    const created = await createProduct(
      cookie,
      makePayload({ isFeatured: true, status: 'published' }),
    );
    const id = created.json().parent._id;

    const first = await app.inject({
      method: 'POST',
      url: `/api/v1/products/${id}/duplicate`,
      headers: { ...CSRF_HEADERS, cookie },
    });
    const second = await app.inject({
      method: 'POST',
      url: `/api/v1/products/${id}/duplicate`,
      headers: { ...CSRF_HEADERS, cookie },
    });

    expect(first.statusCode).toBe(201);
    expect(second.statusCode).toBe(201);

    expect(first.json().parent).toMatchObject({
      parentSlug: 'heavyweight-hoodie-copy',
      status: 'draft',
      isFeatured: false,
    });
    expect(second.json().parent).toMatchObject({
      parentSlug: 'heavyweight-hoodie-copy-2',
      status: 'draft',
      isFeatured: false,
    });
    expect(first.json().variants[0].stock).toEqual([
      { size: 'M', stock: 10 },
      { size: 'L', stock: 5 },
    ]);

    // Every copy's SKUs are unique.
    const skus = await ctx.db.select({ sku: variantStock.sku }).from(variantStock);
    expect(new Set(skus.map((row) => row.sku)).size).toBe(skus.length);
  });

  it('returns 404 PRODUCT_NOT_FOUND for an unknown source', async () => {
    const cookie = await loginCookie(app, manager);
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/products/missing/duplicate',
      headers: { ...CSRF_HEADERS, cookie },
    });

    expect(response.statusCode).toBe(404);
    expect(response.json().error.code).toBe('PRODUCT_NOT_FOUND');
  });
});

describe('DELETE /api/v1/products/:id', () => {
  it('is always a soft delete, even without orders', async () => {
    const cookie = await loginCookie(app, manager);
    const created = await createProduct(cookie, makePayload());
    const id = created.json().parent._id;

    const response = await app.inject({
      method: 'DELETE',
      url: `/api/v1/products/${id}`,
      headers: { ...CSRF_HEADERS, cookie },
    });

    expect(response.statusCode).toBe(204);

    const [product] = await ctx.db
      .select({ deletedAt: products.deletedAt })
      .from(products)
      .where(eq(products.id, id));
    expect(product?.deletedAt).not.toBeNull();

    const variants = await ctx.db
      .select({ deletedAt: productVariants.deletedAt })
      .from(productVariants)
      .where(eq(productVariants.productId, id));
    expect(variants.length).toBeGreaterThan(0);
    expect(variants.every((variant) => variant.deletedAt !== null)).toBe(true);

    const list = await getProducts(cookie);
    expect(list.json()).toEqual([]);

    const secondDelete = await app.inject({
      method: 'DELETE',
      url: `/api/v1/products/${id}`,
      headers: { ...CSRF_HEADERS, cookie },
    });
    expect(secondDelete.statusCode).toBe(404);
    expect(secondDelete.json().error.code).toBe('PRODUCT_NOT_FOUND');
  });

  it('returns 404 for an unknown product', async () => {
    const cookie = await loginCookie(app, manager);
    const response = await app.inject({
      method: 'DELETE',
      url: '/api/v1/products/missing',
      headers: { ...CSRF_HEADERS, cookie },
    });

    expect(response.statusCode).toBe(404);
    expect(response.json().error.code).toBe('PRODUCT_NOT_FOUND');
  });
});

describe('PATCH /api/v1/products/:id/featured and /status', () => {
  it('updates both flags', async () => {
    const cookie = await loginCookie(app, manager);
    const created = await createProduct(cookie, makePayload());
    const id = created.json().parent._id;

    const featured = await app.inject({
      method: 'PATCH',
      url: `/api/v1/products/${id}/featured`,
      headers: { ...CSRF_HEADERS, cookie },
      payload: { isFeatured: true },
    });
    expect(featured.statusCode).toBe(204);

    const status = await app.inject({
      method: 'PATCH',
      url: `/api/v1/products/${id}/status`,
      headers: { ...CSRF_HEADERS, cookie },
      payload: { status: 'archived' },
    });
    expect(status.statusCode).toBe(204);

    const detail = await getProduct(cookie, id);
    expect(detail.json().parent).toMatchObject({ isFeatured: true, status: 'archived' });
  });

  it('returns 404 for unknown products', async () => {
    const cookie = await loginCookie(app, manager);

    const featured = await app.inject({
      method: 'PATCH',
      url: '/api/v1/products/missing/featured',
      headers: { ...CSRF_HEADERS, cookie },
      payload: { isFeatured: true },
    });
    expect(featured.statusCode).toBe(404);

    const status = await app.inject({
      method: 'PATCH',
      url: '/api/v1/products/missing/status',
      headers: { ...CSRF_HEADERS, cookie },
      payload: { status: 'draft' },
    });
    expect(status.statusCode).toBe(404);
  });
});

describe('POST /api/v1/products/bulk', () => {
  function bulk(cookie: string, payload: Record<string, unknown>) {
    return app.inject({
      method: 'POST',
      url: '/api/v1/products/bulk',
      headers: { ...CSRF_HEADERS, cookie },
      payload,
    });
  }

  it('applies publish, featured, discount and delete actions', async () => {
    const cookie = await loginCookie(app, manager);
    const first = await createProduct(
      cookie,
      makePayload({ name: 'One', parentSlug: 'one', status: 'draft', variants: [makeVariant({ basePrice: 1000, discount: 0 })] }),
    );
    const second = await createProduct(
      cookie,
      makePayload({ name: 'Two', parentSlug: 'two', status: 'draft', variants: [makeVariant({ basePrice: 2000, discount: 0 })] }),
    );
    const ids = [first.json().parent._id, second.json().parent._id];

    expect((await bulk(cookie, { ids, action: { type: 'publish' } })).statusCode).toBe(204);
    expect((await bulk(cookie, { ids, action: { type: 'featured', value: true } })).statusCode).toBe(204);

    const discount = await bulk(cookie, {
      ids,
      action: { type: 'discount', percent: 40 },
    });
    expect(discount.statusCode).toBe(204);

    const list = await getProducts(cookie);
    expect(list.json().every((group: { parent: { status: string; isFeatured: boolean } }) =>
      group.parent.status === 'published' && group.parent.isFeatured,
    )).toBe(true);
    const prices = list
      .json()
      .flatMap((group: { variants: { basePrice: number; discount: number; salePrice: number }[] }) =>
        group.variants,
      );
    expect(prices).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ discount: 40, salePrice: 600 }),
        expect.objectContaining({ discount: 40, salePrice: 1200 }),
      ]),
    );

    expect((await bulk(cookie, { ids, action: { type: 'delete' } })).statusCode).toBe(204);
    expect((await getProducts(cookie)).json()).toEqual([]);
  });

  it('rejects an out-of-range discount and more than 200 ids', async () => {
    const cookie = await loginCookie(app, manager);

    const percent = await bulk(cookie, {
      ids: ['anything'],
      action: { type: 'discount', percent: 101 },
    });
    expect(percent.statusCode).toBe(400);
    expect(percent.json().error.code).toBe('VALIDATION_ERROR');

    const tooMany = await bulk(cookie, {
      ids: Array.from({ length: 201 }, (_, index) => `id-${index}`),
      action: { type: 'publish' },
    });
    expect(tooMany.statusCode).toBe(400);
    expect(tooMany.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 403 for staff', async () => {
    const cookie = await loginCookie(app, staff);
    const response = await bulk(cookie, {
      ids: ['anything'],
      action: { type: 'publish' },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json().error.code).toBe('FORBIDDEN');
  });
});

