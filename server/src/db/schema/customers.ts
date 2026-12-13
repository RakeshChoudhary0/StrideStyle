import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { createdAt, updatedAt } from './columns.js';
import { products } from './catalog.js';
import { addressTypeEnum } from './enums.js';

/** User in src/types/index.ts. `phone` and lower(email) are the login identities. */
export const customers = pgTable(
  'customers',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    phone: text('phone').notNull().unique(),
    email: text('email').notNull(),
    isVerified: boolean('is_verified').notNull().default(false),
    verifiedTime: timestamp('verified_time', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex('customers_email_lower_key').on(sql`lower(${table.email})`),
    index('customers_name_trgm_idx').using('gin', table.name.op('gin_trgm_ops')),
    index('customers_email_trgm_idx').using('gin', table.email.op('gin_trgm_ops')),
    index('customers_phone_trgm_idx').using('gin', table.phone.op('gin_trgm_ops')),
  ],
);

export const addresses = pgTable(
  'addresses',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    fullName: text('full_name').notNull(),
    addressLine1: text('address_line1').notNull(),
    addressLine2: text('address_line2').notNull().default(''),
    city: text('city').notNull(),
    state: text('state').notNull(),
    pincode: text('pincode').notNull(),
    country: text('country').notNull().default('India'),
    phone: text('phone').notNull(),
    type: addressTypeEnum('type').notNull().default('home'),
    isDefault: boolean('is_default').notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index('addresses_user_id_idx').on(table.userId)],
);

/**
 * `product_id` points at the parent product, matching the current Favorite
 * contract; a unique pair stops duplicate favourites at the database level.
 */
export const favorites = pgTable(
  'favorites',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex('favorites_user_product_key').on(table.userId, table.productId),
    index('favorites_product_id_idx').on(table.productId),
  ],
);
