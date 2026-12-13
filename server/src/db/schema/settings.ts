import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  integer,
  pgTable,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

/** StoreSettings. Singleton row: the id check is the database-level guarantee. */
export const storeSettings = pgTable(
  'store_settings',
  {
    id: integer('id').primaryKey().default(1),
    storeName: text('store_name').notNull(),
    storeTagline: text('store_tagline').notNull().default(''),
    logoUrl: text('logo_url').notNull().default(''),
    contactEmail: text('contact_email').notNull(),
    contactPhone: text('contact_phone').notNull(),
    gstNumber: text('gst_number').notNull().default(''),
    address: text('address').notNull().default(''),
    city: text('city').notNull().default(''),
    state: text('state').notNull().default(''),
    pincode: text('pincode').notNull().default(''),
    freeDeliveryThreshold: integer('free_delivery_threshold').notNull().default(0),
    flatShippingFee: integer('flat_shipping_fee').notNull().default(0),
    estimatedDeliveryDays: text('estimated_delivery_days').notNull().default(''),
    enableCod: boolean('enable_cod').notNull().default(true),
    enableUpi: boolean('enable_upi').notNull().default(true),
    enableCard: boolean('enable_card').notNull().default(true),
    enableNetBanking: boolean('enable_net_banking').notNull().default(true),
    lowStockThreshold: integer('low_stock_threshold').notNull().default(5),
    emailOnNewOrder: boolean('email_on_new_order').notNull().default(true),
    emailOnLowStock: boolean('email_on_low_stock').notNull().default(true),
    dailySummaryEmail: boolean('daily_summary_email').notNull().default(false),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('store_settings_singleton', sql`${table.id} = 1`),
    check('store_settings_free_delivery_threshold_non_negative', sql`${table.freeDeliveryThreshold} >= 0`),
    check('store_settings_flat_shipping_fee_non_negative', sql`${table.flatShippingFee} >= 0`),
    check('store_settings_low_stock_threshold_non_negative', sql`${table.lowStockThreshold} >= 0`),
  ],
);
