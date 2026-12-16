import { and, eq } from 'drizzle-orm';
import { stockMovements, variantStock } from '../db/schema/index.js';
import type { stockMovementReasonEnum } from '../db/schema/index.js';
import type { AppTransaction } from '../db/types.js';
import { AppError } from '../lib/errors.js';
import { newId } from '../lib/ids.js';

export type StockMovementReason = (typeof stockMovementReasonEnum.enumValues)[number];

export interface StockActor {
  /** Null for system movements; FK keeps the ledger if the admin is removed. */
  adminId: string | null;
}

export interface AdjustStockInput {
  variantId: string;
  size: string;
  /** Exactly one of `delta` / `set`. `set` is turned into a signed delta. */
  delta?: number;
  set?: number;
  reason: StockMovementReason;
  actor: StockActor;
  /** Optional link to the order/edit that caused the movement. */
  refId?: string | null;
  /**
   * Required when the (variant, size) row does not exist yet. The product
   * service builds it with the same scheme as the seed (domain/sku.ts).
   */
  sku?: string;
}

function insufficientStock(size: string): AppError {
  return new AppError(
    409,
    'INSUFFICIENT_STOCK',
    `Stock for size ${size} cannot go below zero.`,
  );
}

/**
 * The only way stock is ever written. Locks the (variant, size) row with
 * SELECT ... FOR UPDATE, applies either an absolute value or a delta, and
 * appends the signed difference to the stock ledger in the same transaction.
 *
 * Callers pass `set` for absolute edits (product form) and `delta` for
 * increments/decrements (orders). Because the delta is computed under the row
 * lock, two concurrent writers serialise instead of overwriting each other.
 */
export async function adjust(tx: AppTransaction, input: AdjustStockInput): Promise<number> {
  const hasDelta = input.delta !== undefined;
  const hasSet = input.set !== undefined;

  if (hasDelta === hasSet) {
    throw new AppError(
      400,
      'INVALID_STOCK_ADJUSTMENT',
      'Provide exactly one of delta or set.',
    );
  }

  const [current] = await tx
    .select({ stock: variantStock.stock })
    .from(variantStock)
    .where(
      and(
        eq(variantStock.variantId, input.variantId),
        eq(variantStock.size, input.size),
      ),
    )
    .for('update');

  const currentStock = current?.stock ?? 0;
  const nextStock = hasSet ? input.set! : currentStock + input.delta!;

  if (!Number.isInteger(nextStock) || nextStock < 0) {
    throw insufficientStock(input.size);
  }

  const change = nextStock - currentStock;

  if (!current) {
    if (!input.sku) {
      throw new AppError(
        500,
        'STOCK_SKU_MISSING',
        'A SKU is required when opening a new stock row.',
      );
    }

    await tx.insert(variantStock).values({
      variantId: input.variantId,
      size: input.size,
      stock: nextStock,
      sku: input.sku,
    });
  } else if (change !== 0) {
    await tx
      .update(variantStock)
      .set({ stock: nextStock, updatedAt: new Date() })
      .where(
        and(
          eq(variantStock.variantId, input.variantId),
          eq(variantStock.size, input.size),
        ),
      );
  }

  if (change !== 0) {
    await tx.insert(stockMovements).values({
      id: newId(),
      variantId: input.variantId,
      size: input.size,
      delta: change,
      reason: input.reason,
      refId: input.refId ?? null,
      actorAdminId: input.actor.adminId,
    });
  }

  return nextStock;
}

export interface RemoveStockSizeInput {
  variantId: string;
  size: string;
  reason: StockMovementReason;
  actor: StockActor;
  refId?: string | null;
}

/**
 * Drops a size from a variant (the product form no longer enables it). The row
 * is locked first and any remaining stock is written off in the ledger, so the
 * SKU can be reused if the size comes back later.
 */
export async function removeSize(
  tx: AppTransaction,
  input: RemoveStockSizeInput,
): Promise<void> {
  const [current] = await tx
    .select({ stock: variantStock.stock })
    .from(variantStock)
    .where(
      and(
        eq(variantStock.variantId, input.variantId),
        eq(variantStock.size, input.size),
      ),
    )
    .for('update');

  if (!current) {
    return;
  }

  if (current.stock !== 0) {
    await tx.insert(stockMovements).values({
      id: newId(),
      variantId: input.variantId,
      size: input.size,
      delta: -current.stock,
      reason: input.reason,
      refId: input.refId ?? null,
      actorAdminId: input.actor.adminId,
    });
  }

  await tx
    .delete(variantStock)
    .where(
      and(
        eq(variantStock.variantId, input.variantId),
        eq(variantStock.size, input.size),
      ),
    );
}
