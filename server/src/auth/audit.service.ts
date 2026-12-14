import { auditLog } from '../db/schema/index.js';
import type { AppTransaction } from '../db/types.js';
import { newId } from '../lib/ids.js';

/**
 * Audit actions written by the auth module. Kept as a closed set so reports can
 * rely on the values.
 */
export type AuthAuditAction =
  | 'auth.login'
  | 'auth.login_failed'
  | 'auth.password_change'
  | 'admin.profile_change';

export interface AuditEntry {
  /** Null for events without a known actor (unknown-email failures, system). */
  adminId: string | null;
  action: AuthAuditAction;
  entity: 'admin' | 'session';
  entityId: string;
  meta?: Record<string, unknown>;
}

/**
 * Appends one audit row inside the caller's transaction, so the audit entry and
 * the business change commit or roll back together. Never put secrets, tokens
 * or free-form PII in `meta`; ids and enumerated reasons only.
 */
export async function recordAudit(tx: AppTransaction, entry: AuditEntry): Promise<void> {
  await tx.insert(auditLog).values({
    id: newId(),
    adminId: entry.adminId,
    action: entry.action,
    entity: entry.entity,
    entityId: entry.entityId,
    meta: entry.meta ?? {},
  });
}
