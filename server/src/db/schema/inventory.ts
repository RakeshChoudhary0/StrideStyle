import { sql } from 'drizzle-orm';
import { check, index, integer, pgTable, text } from 'drizzle-orm/pg-core';
import { createdAt } from './columns.js';
import { admins } from './auth.js';
import { productVariants } from './catalog.js';
import { stockMovementReasonEnum } from './enums.js';

/**
 * Append-only stock ledger. Rows are never updated or deleted; current stock
 * lives in variant_stock and is only changed through stock.service (row locks).
 * RESTRICT on the variant keeps the ledger intact if a variant is ever removed.
 */
export const stockMovements = pgTable(
  'stock_movements',
  {
    id: text('id').primaryKey(),
    variantId: text('variant_id')
      .notNull()
      .references(() => productVariants.id, { onDelete: 'restrict' }),
    size: text('size').notNull(),
    delta: integer('delta').notNull(),
    reason: stockMovementReasonEnum('reason').notNull(),
    refId: text('ref_id'),
    actorAdminId: text('actor_admin_id').references(() => admins.id, {
      onDelete: 'set null',
    }),
    createdAt: createdAt(),
  },
  (table) => [
    index('stock_movements_variant_created_idx').on(table.variantId, table.createdAt),
    index('stock_movements_ref_id_idx').on(table.refId),
    check('stock_movements_delta_non_zero', sql`${table.delta} <> 0`),
  ],
);
