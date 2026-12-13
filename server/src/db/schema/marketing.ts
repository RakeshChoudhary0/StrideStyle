import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { createdAt, updatedAt } from './columns.js';
import { couponTypeEnum } from './enums.js';

/**
 * Discount codes. Uniqueness is on lower(code) so "STRIDE15" and "stride15"
 * cannot both exist. The code is still stored as typed for display.
 */
export const coupons = pgTable(
  'coupons',
  {
    id: text('id').primaryKey(),
    code: text('code').notNull(),
    description: text('description').notNull().default(''),
    type: couponTypeEnum('type').notNull(),
    value: integer('value').notNull(),
    minOrderAmount: integer('min_order_amount').notNull().default(0),
    maxDiscountAmount: integer('max_discount_amount'),
    usageCount: integer('usage_count').notNull().default(0),
    usageLimit: integer('usage_limit').notNull().default(0),
    validFrom: timestamp('valid_from', { withTimezone: true }).notNull(),
    validUntil: timestamp('valid_until', { withTimezone: true }).notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex('coupons_code_lower_key').on(sql`lower(${table.code})`),
    index('coupons_is_active_idx').on(table.isActive),
    check('coupons_value_positive', sql`${table.value} > 0`),
    check(
      'coupons_percent_value_range',
      sql`${table.type} <> 'percent' OR (${table.value} >= 1 AND ${table.value} <= 100)`,
    ),
    check('coupons_min_order_amount_non_negative', sql`${table.minOrderAmount} >= 0`),
    check(
      'coupons_max_discount_amount_non_negative',
      sql`${table.maxDiscountAmount} IS NULL OR ${table.maxDiscountAmount} >= 0`,
    ),
    check('coupons_usage_count_non_negative', sql`${table.usageCount} >= 0`),
    check('coupons_usage_limit_non_negative', sql`${table.usageLimit} >= 0`),
    check('coupons_validity_range', sql`${table.validUntil} > ${table.validFrom}`),
  ],
);
