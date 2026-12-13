/**
 * Seeds the database from the committed JSON fixtures in server/seeds.
 *
 * Why fixtures instead of importing src/mocks: the API is a separate
 * deployment unit and must never depend on frontend code at runtime. The mocks
 * are exported once with `pnpm db:export` (see scripts/export-mocks.ts) and the
 * resulting JSON is committed.
 *
 * Guarantees:
 * - Idempotent. Every table is upserted on its primary key, so running the seed
 *   twice leaves the same rows (row counts included).
 * - Mock ids are kept (par-1, cust-1, SS-2401, ...). Rows created later through
 *   the API get prefixed ULIDs, so the two id spaces never collide.
 * - Every variant_stock row gets a stored, globally unique SKU.
 * - The opening stock ledger (reason `seed`) sums to variant_stock.stock.
 * - The admin password is argon2id; there are no credentials in the fixtures.
 *
 * Run with: pnpm db:seed [--shift-to-now]
 */
import { copyFile, mkdir, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { hash } from '@node-rs/argon2';
import { getTableColumns, sql, type SQL } from 'drizzle-orm';
import type { PgColumn, PgTable, PgUpdateSetSource } from 'drizzle-orm/pg-core';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { loadEnv } from '../config/env.js';
import * as schema from './schema/index.js';
import {
  addresses,
  admins,
  categories,
  coupons,
  customers,
  favorites,
  notificationReads,
  notifications,
  orderItems,
  orderNotes,
  orders,
  orderStatusHistory,
  products,
  productVariants,
  stockMovements,
  storeSettings,
  variantStock,
} from './schema/index.js';

const FIXTURES_DIR = fileURLToPath(new URL('../../seeds', import.meta.url));
/** server/src/db -> repo root -> src/assets/images */
const ASSETS_DIR = fileURLToPath(new URL('../../../src/assets/images', import.meta.url));
const UPLOADS_DIR = fileURLToPath(new URL('../../uploads/seed', import.meta.url));

const ASSET_URL_PREFIX = '/src/assets/images/';
const UPLOAD_URL_PREFIX = '/uploads/seed/';

/** Mirrors the lower bound the API enforces for admin passwords. */
const MIN_PASSWORD_LENGTH = 12;

/**
 * Demo-only operators. Emails are identity, not credentials: their password is
 * SEED_ADMIN_PASSWORD and they are only created when SEED_DEMO_USERS=true.
 */
const DEMO_MANAGER = {
  id: 'adm-2',
  name: 'Riya Kapoor',
  email: 'manager@stridestyle.com',
  role: 'manager',
} as const;
const DEMO_STAFF = {
  id: 'adm-3',
  name: 'Neel Shah',
  email: 'staff@stridestyle.com',
  role: 'staff',
} as const;

export type SeedDatabase = PostgresJsDatabase<typeof schema>;
type SeedTransaction = Parameters<Parameters<SeedDatabase['transaction']>[0]>[0];

type SeedCategoryStatus = 'active' | 'inactive';
type SeedGender = 'mens' | 'womens' | 'unisex';
type SeedApparelType = 'Topwear' | 'Bottomwear';
type SeedProductStatus = 'published' | 'draft' | 'archived';
type SeedOrderStatus = 'placed' | 'packed' | 'shipped' | 'delivered' | 'cancelled' | 'returned';
type SeedPaymentMethod = 'cod' | 'upi' | 'card' | 'netbanking';
type SeedPaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';
type SeedCouponType = 'percent' | 'flat';
type SeedAddressType = 'home' | 'work' | 'other';
type SeedNotificationType = 'order' | 'low_stock' | 'system';
type SeedAdminRole = 'super_admin' | 'manager' | 'staff';

/**
 * Fixture shapes. Dates are ISO-8601 strings; `salePrice`, `totalColors` and
 * `sizes` are exported from the mocks for completeness but are not inserted
 * (sale_price is a generated column, colours and sizes are derived from the
 * variant/stock rows).
 */
interface FixtureCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  status: SeedCategoryStatus;
  createdAt: string;
}

interface FixtureProduct {
  _id: string;
  name: string;
  description: string;
  parentSlug: string;
  categorySlug: string;
  gender: SeedGender;
  type: SeedApparelType;
  style: string;
  totalColors: { colorName: string; hex: string; productSlug: string }[];
  isFeatured: boolean;
  status: SeedProductStatus;
  createdAt: string;
}

interface FixtureVariant {
  _id: string;
  parent: string;
  name: string;
  slug: string;
  color: string;
  colorName: string;
  basePrice: number;
  salePrice: number;
  discount: number;
  images: string[];
  sizes: string[];
  stock: { size: string; stock: number }[];
  isFreeDelivery: boolean;
}

interface FixtureCustomer {
  id: string;
  name: string;
  phone: string;
  email: string;
  isVerified: boolean;
  verifiedTime: string | null;
  createdAt: string;
  updatedAt: string;
}

interface FixtureAddress {
  id: string;
  userId: string;
  fullName: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  phone: string;
  type: SeedAddressType;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

interface FixtureFavorite {
  id: string;
  userId: string;
  productId: string;
  createdAt: string;
}

interface FixtureOrder {
  id: string;
  userId: string;
  totalAmount: number;
  subtotal: number;
  deliveryFee: number;
  discountAmount: number;
  orderStatus: SeedOrderStatus;
  paymentMethod: SeedPaymentMethod;
  paymentStatus: SeedPaymentStatus;
  shippingAddressId: string;
  billingAddressId: string | null;
  trackingNumber?: string;
  internalNotes: string[];
  createdAt: string;
  updatedAt: string;
}

interface FixtureOrderItem {
  id: string;
  orderId: string;
  productId: string;
  variantId: string | null;
  productName: string;
  colorName: string;
  size: string;
  image: string;
  quantity: number;
  price: number;
  createdAt: string;
}

interface FixtureOrderHistory {
  id: string;
  orderId: string;
  status: SeedOrderStatus;
  note: string;
  createdAt: string;
}

interface FixtureCoupon {
  id: string;
  code: string;
  description: string;
  type: SeedCouponType;
  value: number;
  minOrderAmount: number;
  maxDiscountAmount: number | null;
  usageCount: number;
  usageLimit: number;
  validFrom: string;
  validUntil: string;
  isActive: boolean;
  createdAt: string;
}

interface FixtureNotification {
  id: string;
  type: SeedNotificationType;
  title: string;
  description: string;
  href: string;
  isRead: boolean;
  createdAt: string;
}

interface FixtureSettings {
  storeName: string;
  storeTagline: string;
  logoUrl: string;
  contactEmail: string;
  contactPhone: string;
  gstNumber: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  freeDeliveryThreshold: number;
  flatShippingFee: number;
  estimatedDeliveryDays: string;
  enableCOD: boolean;
  enableUPI: boolean;
  enableCard: boolean;
  enableNetBanking: boolean;
  lowStockThreshold: number;
  emailOnNewOrder: boolean;
  emailOnLowStock: boolean;
  dailySummaryEmail: boolean;
}

interface FixtureAdmin {
  id: string;
  name: string;
  email: string;
  role: SeedAdminRole;
}

/** The seed-only subset of the environment. */
export interface SeedEnvInput {
  SEED_ADMIN_EMAIL?: string | undefined;
  SEED_ADMIN_PASSWORD?: string | undefined;
  SEED_DEMO_USERS?: boolean | undefined;
}

export interface SeedConfig {
  adminEmail: string;
  adminPassword: string;
  demoUsers: boolean;
}

export interface SeedOptions {
  /** Shift every timestamp so the newest order equals "now". */
  shiftToNow?: boolean;
  /** Clock used by --shift-to-now; injectable for deterministic tests. */
  now?: Date;
  /** Credentials/config; defaults to SEED_* from server/.env. */
  config?: SeedConfig;
  fixturesDir?: string;
  assetsDir?: string;
  uploadsDir?: string;
  log?: (message: string) => void;
}

export interface SeedResult {
  counts: Record<string, number>;
  shiftMs: number;
}

/**
 * Refuses to run without real admin credentials: a seeded login with a default
 * or short password would be the weakest account in the system.
 */
export function resolveSeedConfig(input: SeedEnvInput): SeedConfig {
  const issues: string[] = [];
  const adminEmail = input.SEED_ADMIN_EMAIL?.trim() ?? '';
  const adminPassword = input.SEED_ADMIN_PASSWORD ?? '';

  if (adminEmail.length === 0) {
    issues.push('SEED_ADMIN_EMAIL is required (the email the seeded admin logs in with).');
  }
  if (adminPassword.length === 0) {
    issues.push('SEED_ADMIN_PASSWORD is required.');
  } else if (adminPassword.length < MIN_PASSWORD_LENGTH) {
    issues.push(`SEED_ADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }

  if (issues.length > 0) {
    throw new Error(
      [
        'Refusing to seed: invalid or missing seed configuration.',
        ...issues.map((issue) => `  - ${issue}`),
        '',
        'Set them in server/.env (see server/.env.example).',
      ].join('\n'),
    );
  }

  return { adminEmail, adminPassword, demoUsers: input.SEED_DEMO_USERS === true };
}

/**
 * `{PARENTSLUG first 6}-{COLOR first 3}-{SIZE}`, uppercased and stripped of
 * punctuation, with -2/-3/... appended on collision so seeding never fails.
 *
 * The colour part comes from `colorName`, not the stored `color` column: that
 * column holds a hex swatch ("#141416"), which would produce an unreadable SKU.
 */
export function buildSku(
  parentSlug: string,
  colorName: string,
  size: string,
  used: Set<string>,
): string {
  const parent = alphanumeric(parentSlug).slice(0, 6);
  const color = alphanumeric(colorName).slice(0, 3);
  const base = `${parent}-${color}-${alphanumeric(size)}`;

  let sku = base;
  let suffix = 2;
  while (used.has(sku)) {
    sku = `${base}-${suffix}`;
    suffix += 1;
  }

  used.add(sku);
  return sku;
}

function alphanumeric(value: string): string {
  return value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}

/**
 * argon2id with the library defaults (m=19 MiB, t=2, p=1); Argon2id is
 * @node-rs/argon2's documented default algorithm. The seed test asserts the
 * encoded hash carries the `$argon2id$` prefix.
 */
function hashPassword(password: string): Promise<string> {
  return hash(password);
}

/**
 * Loads the committed fixtures, mirrors the product images into
 * server/uploads/seed, and upserts every seeded row in one transaction.
 */
export async function seedDatabase(
  db: SeedDatabase,
  options: SeedOptions = {},
): Promise<SeedResult> {
  const log = options.log ?? (() => undefined);
  const config = options.config ?? resolveSeedConfig(loadEnv());
  const fixturesDir = options.fixturesDir ?? FIXTURES_DIR;

  const [
    fixtureCategories,
    fixtureProducts,
    fixtureVariants,
    fixtureCustomers,
    fixtureAddresses,
    fixtureFavorites,
    fixtureOrders,
    fixtureOrderItems,
    fixtureOrderHistory,
    fixtureCoupons,
    fixtureNotifications,
    fixtureSettings,
    fixtureAdmin,
  ] = await Promise.all([
    readFixture<FixtureCategory[]>(fixturesDir, 'categories'),
    readFixture<FixtureProduct[]>(fixturesDir, 'products'),
    readFixture<FixtureVariant[]>(fixturesDir, 'variants'),
    readFixture<FixtureCustomer[]>(fixturesDir, 'customers'),
    readFixture<FixtureAddress[]>(fixturesDir, 'addresses'),
    readFixture<FixtureFavorite[]>(fixturesDir, 'favorites'),
    readFixture<FixtureOrder[]>(fixturesDir, 'orders'),
    readFixture<FixtureOrderItem[]>(fixturesDir, 'order-items'),
    readFixture<FixtureOrderHistory[]>(fixturesDir, 'order-status-history'),
    readFixture<FixtureCoupon[]>(fixturesDir, 'coupons'),
    readFixture<FixtureNotification[]>(fixturesDir, 'notifications'),
    readFixture<FixtureSettings>(fixturesDir, 'settings'),
    readFixture<FixtureAdmin>(fixturesDir, 'admin'),
  ]);

  const copiedImages = await copySeedImages(
    options.assetsDir ?? ASSETS_DIR,
    options.uploadsDir ?? UPLOADS_DIR,
  );
  log(`copied ${copiedImages} images to ${options.uploadsDir ?? UPLOADS_DIR}`);

  // One offset for every timestamp keeps the relative timeline intact, so the
  // dashboard's "last 30 days" charts stay meaningful after shifting.
  const newestOrderMs = Math.max(...fixtureOrders.map((order) => Date.parse(order.createdAt)));
  const now = options.now ?? new Date();
  const shiftMs = options.shiftToNow ? now.getTime() - newestOrderMs : 0;
  const shift = (iso: string): Date => new Date(Date.parse(iso) + shiftMs);
  const shiftOptional = (iso: string | null): Date | null => (iso === null ? null : shift(iso));
  const referenceAt = new Date(newestOrderMs + shiftMs);

  const adminRows: (typeof admins.$inferInsert)[] = [
    {
      id: fixtureAdmin.id,
      name: fixtureAdmin.name,
      email: config.adminEmail,
      role: fixtureAdmin.role,
      passwordHash: await hashPassword(config.adminPassword),
      isActive: true,
      createdAt: referenceAt,
      updatedAt: referenceAt,
    },
  ];

  if (config.demoUsers) {
    for (const demo of [DEMO_MANAGER, DEMO_STAFF]) {
      adminRows.push({
        id: demo.id,
        name: demo.name,
        email: demo.email,
        role: demo.role,
        passwordHash: await hashPassword(config.adminPassword),
        isActive: true,
        createdAt: referenceAt,
        updatedAt: referenceAt,
      });
    }
  }

  const categoryRows = fixtureCategories.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    image: rewriteAssetUrl(row.image),
    status: row.status,
    createdAt: shift(row.createdAt),
    updatedAt: shift(row.createdAt),
  }));

  const productRows = fixtureProducts.map((row) => ({
    id: row._id,
    name: row.name,
    description: row.description,
    parentSlug: row.parentSlug,
    categorySlug: row.categorySlug,
    gender: row.gender,
    type: row.type,
    style: row.style,
    isFeatured: row.isFeatured,
    status: row.status,
    deletedAt: null,
    createdAt: shift(row.createdAt),
    updatedAt: shift(row.createdAt),
  }));

  const productsById = new Map(fixtureProducts.map((product) => [product._id, product]));

  const variantRows: (typeof productVariants.$inferInsert)[] = [];
  const stockRows: (typeof variantStock.$inferInsert)[] = [];
  const movementRows: (typeof stockMovements.$inferInsert)[] = [];

  // SKUs already taken by rows the seed does not own stay reserved, so a
  // manually created variant keeps its SKU when the seed runs again.
  const seedStockKeys = new Set(
    fixtureVariants.flatMap((variant) =>
      variant.stock.map((entry) => `${variant._id}|${entry.size}`),
    ),
  );
  const existingStock = await db
    .select({
      variantId: variantStock.variantId,
      size: variantStock.size,
      sku: variantStock.sku,
    })
    .from(variantStock);
  const usedSkus = new Set(
    existingStock
      .filter((row) => !seedStockKeys.has(`${row.variantId}|${row.size}`))
      .map((row) => row.sku),
  );

  for (const fixtureVariant of fixtureVariants) {
    const parent = productsById.get(fixtureVariant.parent);
    if (!parent) {
      throw new Error(
        `Fixture ${fixtureVariant._id} references unknown product ${fixtureVariant.parent}.`,
      );
    }
    // Variants carry no timestamp in the mock; the parent's creation time is
    // the closest honest value and keeps re-runs byte-identical.
    const variantCreatedAt = shift(parent.createdAt);

    variantRows.push({
      id: fixtureVariant._id,
      productId: fixtureVariant.parent,
      name: fixtureVariant.name,
      slug: fixtureVariant.slug,
      color: fixtureVariant.color,
      colorName: fixtureVariant.colorName,
      basePrice: fixtureVariant.basePrice,
      discount: fixtureVariant.discount,
      images: fixtureVariant.images.map(rewriteAssetUrl),
      isFreeDelivery: fixtureVariant.isFreeDelivery,
      deletedAt: null,
      createdAt: variantCreatedAt,
      updatedAt: variantCreatedAt,
    });

    const stockSizes = fixtureVariant.stock.map((entry) => entry.size);
    if (!sameSizes(stockSizes, fixtureVariant.sizes)) {
      throw new Error(
        `Fixture ${fixtureVariant._id}: sizes and stock entries disagree (${fixtureVariant.sizes.join(',')} vs ${stockSizes.join(',')}).`,
      );
    }

    for (const entry of fixtureVariant.stock) {
      stockRows.push({
        variantId: fixtureVariant._id,
        size: entry.size,
        stock: entry.stock,
        sku: buildSku(parent.parentSlug, fixtureVariant.colorName, entry.size, usedSkus),
        updatedAt: variantCreatedAt,
      });

      // The ledger forbids zero deltas, so a size that opens at 0 simply has no
      // opening movement; SUM(delta) is coalesced to 0 for those sizes.
      if (entry.stock !== 0) {
        movementRows.push({
          id: `sm-seed-${fixtureVariant._id}-${entry.size}`,
          variantId: fixtureVariant._id,
          size: entry.size,
          delta: entry.stock,
          reason: 'seed',
          refId: null,
          actorAdminId: fixtureAdmin.id,
          createdAt: variantCreatedAt,
        });
      }
    }
  }

  const customerRows = fixtureCustomers.map((row) => ({
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email,
    isVerified: row.isVerified,
    verifiedTime: shiftOptional(row.verifiedTime),
    createdAt: shift(row.createdAt),
    updatedAt: shift(row.updatedAt),
  }));

  const addressRows = fixtureAddresses.map((row) => ({
    id: row.id,
    userId: row.userId,
    fullName: row.fullName,
    addressLine1: row.addressLine1,
    addressLine2: row.addressLine2,
    city: row.city,
    state: row.state,
    pincode: row.pincode,
    country: row.country,
    phone: row.phone,
    type: row.type,
    isDefault: row.isDefault,
    createdAt: shift(row.createdAt),
    updatedAt: shift(row.updatedAt),
  }));

  const favoriteRows = fixtureFavorites.map((row) => ({
    id: row.id,
    userId: row.userId,
    productId: row.productId,
    createdAt: shift(row.createdAt),
  }));

  const orderRows = fixtureOrders.map((row) => ({
    id: row.id,
    userId: row.userId,
    subtotal: row.subtotal,
    couponCode: null,
    deliveryFee: row.deliveryFee,
    discountAmount: row.discountAmount,
    totalAmount: row.totalAmount,
    orderStatus: row.orderStatus,
    paymentMethod: row.paymentMethod,
    paymentStatus: row.paymentStatus,
    shippingAddressId: row.shippingAddressId,
    billingAddressId: row.billingAddressId,
    trackingNumber: row.trackingNumber ?? null,
    createdAt: shift(row.createdAt),
    updatedAt: shift(row.updatedAt),
  }));

  const orderItemRows = fixtureOrderItems.map((row) => ({
    id: row.id,
    orderId: row.orderId,
    productId: row.productId,
    variantId: row.variantId,
    productName: row.productName,
    colorName: row.colorName,
    size: row.size,
    image: rewriteAssetUrl(row.image),
    quantity: row.quantity,
    price: row.price,
    createdAt: shift(row.createdAt),
  }));

  const orderHistoryRows = fixtureOrderHistory.map((row) => ({
    id: row.id,
    orderId: row.orderId,
    status: row.status,
    note: row.note,
    actorAdminId: null,
    createdAt: shift(row.createdAt),
  }));

  // Orders.internalNotes is derived from order_notes, so each mock note becomes
  // one row attributed to the seeded admin.
  const orderNoteRows = fixtureOrders.flatMap((order) =>
    order.internalNotes.map((body, index) => ({
      id: `note-${order.id}-${index + 1}`,
      orderId: order.id,
      adminId: fixtureAdmin.id,
      body,
      createdAt: shift(order.createdAt),
    })),
  );

  const couponRows = fixtureCoupons.map((row) => ({
    id: row.id,
    code: row.code,
    description: row.description,
    type: row.type,
    value: row.value,
    minOrderAmount: row.minOrderAmount,
    maxDiscountAmount: row.maxDiscountAmount,
    usageCount: row.usageCount,
    usageLimit: row.usageLimit,
    validFrom: shift(row.validFrom),
    validUntil: shift(row.validUntil),
    isActive: row.isActive,
    createdAt: shift(row.createdAt),
    updatedAt: shift(row.createdAt),
  }));

  const notificationRows = fixtureNotifications.map((row) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    description: row.description,
    href: row.href,
    createdAt: shift(row.createdAt),
  }));

  const notificationReadRows = fixtureNotifications
    .filter((row) => row.isRead)
    .map((row) => ({
      adminId: fixtureAdmin.id,
      notificationId: row.id,
      readAt: shift(row.createdAt),
    }));

  const settingsRow = {
    id: 1,
    storeName: fixtureSettings.storeName,
    storeTagline: fixtureSettings.storeTagline,
    logoUrl: rewriteAssetUrl(fixtureSettings.logoUrl),
    contactEmail: fixtureSettings.contactEmail,
    contactPhone: fixtureSettings.contactPhone,
    gstNumber: fixtureSettings.gstNumber,
    address: fixtureSettings.address,
    city: fixtureSettings.city,
    state: fixtureSettings.state,
    pincode: fixtureSettings.pincode,
    freeDeliveryThreshold: fixtureSettings.freeDeliveryThreshold,
    flatShippingFee: fixtureSettings.flatShippingFee,
    estimatedDeliveryDays: fixtureSettings.estimatedDeliveryDays,
    enableCod: fixtureSettings.enableCOD,
    enableUpi: fixtureSettings.enableUPI,
    enableCard: fixtureSettings.enableCard,
    enableNetBanking: fixtureSettings.enableNetBanking,
    lowStockThreshold: fixtureSettings.lowStockThreshold,
    emailOnNewOrder: fixtureSettings.emailOnNewOrder,
    emailOnLowStock: fixtureSettings.emailOnLowStock,
    dailySummaryEmail: fixtureSettings.dailySummaryEmail,
    updatedAt: referenceAt,
  };

  const counts: Record<string, number> = {};

  await db.transaction(async (tx) => {
    await upsertRows(tx, admins, adminRows, admins.id);
    counts.admins = adminRows.length;

    await upsertRows(tx, categories, categoryRows, categories.id);
    counts.categories = categoryRows.length;

    await upsertRows(tx, products, productRows, products.id);
    counts.products = productRows.length;

    // sale_price is a generated column and must never appear in the update set.
    await upsertRows(tx, productVariants, variantRows, productVariants.id, ['salePrice']);
    counts.productVariants = variantRows.length;

    await upsertRows(tx, variantStock, stockRows, [variantStock.variantId, variantStock.size], [
      'variantId',
      'size',
    ]);
    counts.variantStock = stockRows.length;

    await upsertRows(tx, stockMovements, movementRows, stockMovements.id);
    counts.stockMovements = movementRows.length;

    await upsertRows(tx, customers, customerRows, customers.id);
    counts.customers = customerRows.length;

    await upsertRows(tx, addresses, addressRows, addresses.id);
    counts.addresses = addressRows.length;

    await upsertRows(tx, favorites, favoriteRows, favorites.id);
    counts.favorites = favoriteRows.length;

    await upsertRows(tx, orders, orderRows, orders.id);
    counts.orders = orderRows.length;

    await upsertRows(tx, orderItems, orderItemRows, orderItems.id);
    counts.orderItems = orderItemRows.length;

    await upsertRows(tx, orderStatusHistory, orderHistoryRows, orderStatusHistory.id);
    counts.orderStatusHistory = orderHistoryRows.length;

    await upsertRows(tx, orderNotes, orderNoteRows, orderNotes.id);
    counts.orderNotes = orderNoteRows.length;

    await upsertRows(tx, coupons, couponRows, coupons.id);
    counts.coupons = couponRows.length;

    await upsertRows(tx, notifications, notificationRows, notifications.id);
    counts.notifications = notificationRows.length;

    await upsertRows(
      tx,
      notificationReads,
      notificationReadRows,
      [notificationReads.adminId, notificationReads.notificationId],
      ['adminId', 'notificationId'],
    );
    counts.notificationReads = notificationReadRows.length;

    await upsertRows(tx, storeSettings, [settingsRow], storeSettings.id);
    counts.storeSettings = 1;
  });

  return { counts, shiftMs };
}

async function readFixture<T>(fixturesDir: string, name: string): Promise<T> {
  const raw = await readFile(join(fixturesDir, `${name}.json`), 'utf8');
  return JSON.parse(raw) as T;
}

/**
 * Copies the mock photography into the local uploads folder so the dashboard can
 * serve it from /uploads/seed/... instead of /src/assets/... (a Vite-only path).
 */
async function copySeedImages(assetsDir: string, uploadsDir: string): Promise<number> {
  await mkdir(uploadsDir, { recursive: true });
  const entries = await readdir(assetsDir, { withFileTypes: true });

  let copied = 0;
  for (const entry of entries) {
    if (!entry.isFile()) {
      continue;
    }
    await copyFile(join(assetsDir, entry.name), join(uploadsDir, entry.name));
    copied += 1;
  }
  return copied;
}

/** SVG data URIs (the generated swatches) are stored untouched. */
function rewriteAssetUrl(url: string): string {
  if (!url.startsWith(ASSET_URL_PREFIX)) {
    return url;
  }
  return `${UPLOAD_URL_PREFIX}${url.slice(ASSET_URL_PREFIX.length)}`;
}

function sameSizes(left: string[], right: string[]): boolean {
  if (left.length !== right.length) {
    return false;
  }
  return [...left].sort().join('|') === [...right].sort().join('|');
}

/**
 * Upsert by primary key so a second run updates the same rows instead of
 * duplicating them. `skip` holds primary-key and generated columns, which must
 * stay out of the DO UPDATE set.
 */
async function upsertRows<TTable extends PgTable>(
  tx: SeedTransaction,
  table: TTable,
  rows: TTable['$inferInsert'][],
  target: PgColumn | PgColumn[],
  skip: string[] = [],
): Promise<void> {
  if (rows.length === 0) {
    return;
  }

  await tx
    .insert(table)
    .values(rows)
    .onConflictDoUpdate({
      target,
      set: excludedColumnSet(table, skip) as PgUpdateSetSource<TTable>,
    });
}

function excludedColumnSet(table: PgTable, skip: string[]): Record<string, SQL> {
  const columns = getTableColumns(table) as Record<string, PgColumn>;
  const set: Record<string, SQL> = {};

  for (const [key, column] of Object.entries(columns)) {
    if (skip.includes(key)) {
      continue;
    }
    set[key] = sql.raw(`excluded."${column.name}"`);
  }

  return set;
}

function isDirectRun(): boolean {
  const entry = process.argv[1];
  return entry !== undefined && pathToFileURL(entry).href === import.meta.url;
}

async function main(): Promise<void> {
  const shiftToNow = process.argv.slice(2).includes('--shift-to-now');
  const env = loadEnv();

  const client = postgres(env.DATABASE_URL, {
    max: 1,
    onnotice: () => {
      /* "already exists" chatter is not useful for a seed run */
    },
  });

  try {
    const db = drizzle(client, { schema });
    const result = await seedDatabase(db, {
      shiftToNow,
      log: (message) => console.log(`  ${message}`),
    });

    console.log(
      `Seeded ${FIXTURES_DIR} into ${env.DATABASE_URL.replace(/:[^:@/]*@/, ':***@')}`,
    );
    for (const [table, count] of Object.entries(result.counts)) {
      console.log(`  ${table}: ${count}`);
    }
    if (result.shiftMs !== 0) {
      console.log(`  timestamps shifted by ${Math.round(result.shiftMs / 1000)}s (newest order = now)`);
    }
  } finally {
    await client.end({ timeout: 5 });
  }
}

if (isDirectRun()) {
  main().catch((error: unknown) => {
    // The seed has no logger and must not print credentials, so only the
    // message is written.
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
