import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import type { Env } from '../src/config/env.js';
import { categories, products } from '../src/db/schema/index.js';
import { createTestDatabase, truncateAllTables } from './helpers/db.js';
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

const ctx = createTestDatabase();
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
});

afterAll(async () => {
  await app.close();
  await ctx.close();
});

async function seedCategory(overrides: Partial<typeof categories.$inferInsert> = {}) {
  const row = {
    id: 'cat-hoodies',
    name: 'Hoodies',
    slug: 'hoodies',
    description: 'Heavyweight fleece.',
    image: '/uploads/seed/hoodie.jpg',
    status: 'active' as const,
    ...overrides,
  };
  await ctx.db.insert(categories).values(row);
  return row;
}

async function seedProduct(overrides: Partial<typeof products.$inferInsert> = {}) {
  const row = {
    id: 'par-1',
    name: 'Heavyweight Hoodie',
    parentSlug: 'heavyweight-hoodie',
    categorySlug: 'hoodies',
    gender: 'mens' as const,
    type: 'Topwear' as const,
    style: 'Oversized',
    status: 'published' as const,
    ...overrides,
  };
  await ctx.db.insert(products).values(row);
  return row;
}

function getCatalog(cookie: string) {
  return app.inject({
    method: 'GET',
    url: '/api/v1/categories',
    headers: { cookie },
  });
}

function createCategory(cookie: string, payload: Record<string, unknown>) {
  return app.inject({
    method: 'POST',
    url: '/api/v1/categories',
    headers: { ...CSRF_HEADERS, cookie },
    payload,
  });
}

function patchCategory(cookie: string, id: string, payload: Record<string, unknown>) {
  return app.inject({
    method: 'PATCH',
    url: `/api/v1/categories/${id}`,
    headers: { ...CSRF_HEADERS, cookie },
    payload,
  });
}

function deleteCategory(cookie: string, id: string) {
  return app.inject({
    method: 'DELETE',
    url: `/api/v1/categories/${id}`,
    headers: { ...CSRF_HEADERS, cookie },
  });
}

describe('GET /api/v1/categories', () => {
  it('counts only live products', async () => {
    await seedCategory();
    await seedProduct({ id: 'par-live', parentSlug: 'live-product' });
    await seedProduct({
      id: 'par-deleted',
      parentSlug: 'deleted-product',
      deletedAt: new Date(),
    });

    const cookie = await loginCookie(app, staff);
    const response = await getCatalog(cookie);

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([
      expect.objectContaining({ id: 'cat-hoodies', slug: 'hoodies', productCount: 1 }),
    ]);
  });

  it('returns 401 without a session', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/categories' });
    expect(response.statusCode).toBe(401);
    expect(response.json().error.code).toBe('UNAUTHORIZED');
  });
});

describe('POST /api/v1/categories', () => {
  it('generates the slug from the name when none is supplied', async () => {
    const cookie = await loginCookie(app, manager);

    const response = await createCategory(cookie, {
      name: 'Baggy Denim & Trousers',
      description: 'Wide-leg denim.',
      image: '/uploads/seed/denim.jpg',
      status: 'active',
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({
      name: 'Baggy Denim & Trousers',
      slug: 'baggy-denim-trousers',
      status: 'active',
    });
  });

  it('rejects a duplicate slug with 409 SLUG_TAKEN', async () => {
    await seedCategory();
    const cookie = await loginCookie(app, manager);

    const response = await createCategory(cookie, {
      name: 'Another Hoodies',
      slug: 'hoodies',
      description: '',
      image: '',
      status: 'active',
    });

    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe('SLUG_TAKEN');
  });

  it('returns 403 for staff writes', async () => {
    const cookie = await loginCookie(app, staff);

    const response = await createCategory(cookie, {
      name: 'Tees',
      description: '',
      image: '',
      status: 'active',
    });

    expect(response.statusCode).toBe(403);
    expect(response.json().error.code).toBe('FORBIDDEN');
  });
});

describe('PATCH /api/v1/categories/:id', () => {
  it('cascades a slug rename to every product in the transaction', async () => {
    await seedCategory();
    await seedProduct({ id: 'par-live', parentSlug: 'live-product' });
    await seedProduct({
      id: 'par-deleted',
      parentSlug: 'deleted-product',
      deletedAt: new Date(),
    });

    const cookie = await loginCookie(app, manager);
    const response = await patchCategory(cookie, 'cat-hoodies', { slug: 'fleece' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ slug: 'fleece' });

    const rows = await ctx.db
      .select({ id: products.id, categorySlug: products.categorySlug })
      .from(products);
    expect(rows).toHaveLength(2);
    expect(rows.every((row) => row.categorySlug === 'fleece')).toBe(true);
  });

  it('rejects a slug another category already uses', async () => {
    await seedCategory();
    await seedCategory({ id: 'cat-tees', name: 'Tees', slug: 'tshirts' });

    const cookie = await loginCookie(app, manager);
    const response = await patchCategory(cookie, 'cat-hoodies', { slug: 'tshirts' });

    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe('SLUG_TAKEN');
  });

  it('returns 404 CATEGORY_NOT_FOUND for an unknown id', async () => {
    const cookie = await loginCookie(app, manager);
    const response = await patchCategory(cookie, 'missing', { name: 'Nope' });

    expect(response.statusCode).toBe(404);
    expect(response.json().error.code).toBe('CATEGORY_NOT_FOUND');
  });
});

describe('DELETE /api/v1/categories/:id', () => {
  it('returns 409 CATEGORY_IN_USE with the live product count', async () => {
    await seedCategory();
    await seedProduct();

    const cookie = await loginCookie(app, manager);
    const response = await deleteCategory(cookie, 'cat-hoodies');

    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({
      error: { code: 'CATEGORY_IN_USE', details: { productCount: 1 } },
    });

    const remaining = await ctx.db.select().from(categories);
    expect(remaining).toHaveLength(1);
  });

  it('deletes a category only soft-deleted products reference', async () => {
    await seedCategory();
    await seedCategory({ id: 'cat-tees', name: 'Tees', slug: 'tshirts' });
    await seedProduct({ deletedAt: new Date() });

    const cookie = await loginCookie(app, manager);
    const response = await deleteCategory(cookie, 'cat-hoodies');

    expect(response.statusCode).toBe(204);

    const remaining = await ctx.db.select().from(categories);
    expect(remaining.map((row) => row.slug)).toEqual(['tshirts']);

    const [product] = await ctx.db
      .select({ categorySlug: products.categorySlug })
      .from(products)
      .where(eq(products.id, 'par-1'));
    // Invisible to every read, but the FK has to stay satisfiable.
    expect(product?.categorySlug).toBe('tshirts');
  });

  it('returns 404 for an unknown category', async () => {
    const cookie = await loginCookie(app, manager);
    const response = await deleteCategory(cookie, 'missing');

    expect(response.statusCode).toBe(404);
    expect(response.json().error.code).toBe('CATEGORY_NOT_FOUND');
  });
});
