import { timestamp } from 'drizzle-orm/pg-core';

/**
 * Timestamp columns are always timestamptz. Functions (not a shared object)
 * because drizzle column builders are stateful and must be unique per table.
 */

export function createdAt() {
  return timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
}

export function updatedAt() {
  return timestamp('updated_at', { withTimezone: true }).notNull().defaultNow();
}
