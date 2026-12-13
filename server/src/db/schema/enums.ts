import { pgEnum } from 'drizzle-orm/pg-core';

/**
 * Postgres enums shared by the domain tables. Keeping them here means a value
 * can only be added once, and drizzle-kit emits a single `create type` per enum.
 */

export const productStatusEnum = pgEnum('product_status', ['published', 'draft', 'archived']);

export const genderEnum = pgEnum('gender', ['mens', 'womens', 'unisex']);

export const apparelTypeEnum = pgEnum('apparel_type', ['Topwear', 'Bottomwear']);

export const categoryStatusEnum = pgEnum('category_status', ['active', 'inactive']);

export const orderStatusEnum = pgEnum('order_status', [
  'placed',
  'packed',
  'shipped',
  'delivered',
  'cancelled',
  'returned',
]);

export const paymentMethodEnum = pgEnum('payment_method', ['cod', 'upi', 'card', 'netbanking']);

export const paymentStatusEnum = pgEnum('payment_status', ['pending', 'paid', 'failed', 'refunded']);

export const couponTypeEnum = pgEnum('coupon_type', ['percent', 'flat']);

export const adminRoleEnum = pgEnum('admin_role', ['super_admin', 'manager', 'staff']);

export const notificationTypeEnum = pgEnum('notification_type', ['order', 'low_stock', 'system']);

/**
 * Not named in the task's enum list, but the ledger's `reason` column needs a
 * closed set, otherwise the append-only stock history cannot be audited.
 */
export const stockMovementReasonEnum = pgEnum('stock_movement_reason', [
  'order_placed',
  'order_cancelled',
  'order_returned',
  'manual_adjust',
  'product_edit',
  'seed',
]);

/** Address.kind in src/types/index.ts is a closed set too. */
export const addressTypeEnum = pgEnum('address_type', ['home', 'work', 'other']);
