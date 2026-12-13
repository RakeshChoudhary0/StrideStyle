import { sql } from 'drizzle-orm';
import { check, index, integer, pgTable, text } from 'drizzle-orm/pg-core';
import { admins } from './auth.js';
import { createdAt, updatedAt } from './columns.js';
import { addresses, customers } from './customers.js';
import { products, productVariants } from './catalog.js';
import { orderStatusEnum, paymentMethodEnum, paymentStatusEnum } from './enums.js';

/**
 * Orders. Money columns are integer rupees and cannot go negative.
 * `coupon_code` is snapshotted next to the totals so deleting a coupon never
 * changes the meaning of a past order.
 */
export const orders = pgTable(
  'orders',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'restrict' }),
    subtotal: integer('subtotal').notNull(),
    couponCode: text('coupon_code'),
    deliveryFee: integer('delivery_fee').notNull().default(0),
    discountAmount: integer('discount_amount').notNull().default(0),
    totalAmount: integer('total_amount').notNull(),
    orderStatus: orderStatusEnum('order_status').notNull().default('placed'),
    paymentMethod: paymentMethodEnum('payment_method').notNull(),
    paymentStatus: paymentStatusEnum('payment_status').notNull().default('pending'),
    shippingAddressId: text('shipping_address_id')
      .notNull()
      .references(() => addresses.id, { onDelete: 'restrict' }),
    billingAddressId: text('billing_address_id').references(() => addresses.id, {
      onDelete: 'restrict',
    }),
    trackingNumber: text('tracking_number'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index('orders_created_at_idx').on(table.createdAt.desc()),
    index('orders_user_id_idx').on(table.userId),
    index('orders_order_status_idx').on(table.orderStatus),
    index('orders_id_trgm_idx').using('gin', table.id.op('gin_trgm_ops')),
    check('orders_subtotal_non_negative', sql`${table.subtotal} >= 0`),
    check('orders_delivery_fee_non_negative', sql`${table.deliveryFee} >= 0`),
    check('orders_discount_amount_non_negative', sql`${table.discountAmount} >= 0`),
    check('orders_total_amount_non_negative', sql`${table.totalAmount} >= 0`),
  ],
);

/**
 * Line items keep catalog snapshots (name/color/size/image/price) so an order
 * still renders correctly after the product is renamed, re-priced or archived.
 * RESTRICT means a referenced product/variant row cannot be hard-deleted.
 */
export const orderItems = pgTable(
  'order_items',
  {
    id: text('id').primaryKey(),
    orderId: text('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    variantId: text('variant_id').references(() => productVariants.id, {
      onDelete: 'restrict',
    }),
    productName: text('product_name').notNull(),
    colorName: text('color_name').notNull(),
    size: text('size').notNull(),
    image: text('image').notNull().default(''),
    quantity: integer('quantity').notNull(),
    price: integer('price').notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    index('order_items_order_id_idx').on(table.orderId),
    index('order_items_product_id_idx').on(table.productId),
    check('order_items_quantity_positive', sql`${table.quantity} > 0`),
    check('order_items_price_non_negative', sql`${table.price} >= 0`),
  ],
);

/** Status timeline. `actor_admin_id` is nullable because some transitions are system events. */
export const orderStatusHistory = pgTable(
  'order_status_history',
  {
    id: text('id').primaryKey(),
    orderId: text('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    status: orderStatusEnum('status').notNull(),
    note: text('note').notNull().default(''),
    actorAdminId: text('actor_admin_id').references(() => admins.id, {
      onDelete: 'set null',
    }),
    createdAt: createdAt(),
  },
  (table) => [
    index('order_status_history_order_created_idx').on(table.orderId, table.createdAt),
  ],
);

/** Internal order notes, one row per note (Orders.internalNotes is derived). */
export const orderNotes = pgTable(
  'order_notes',
  {
    id: text('id').primaryKey(),
    orderId: text('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    adminId: text('admin_id')
      .notNull()
      .references(() => admins.id, { onDelete: 'restrict' }),
    body: text('body').notNull(),
    createdAt: createdAt(),
  },
  (table) => [index('order_notes_order_created_idx').on(table.orderId, table.createdAt)],
);
