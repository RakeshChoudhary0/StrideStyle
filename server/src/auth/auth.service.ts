import { and, asc, eq, gte, gt, isNull, lt, sql } from 'drizzle-orm';
import { admins, loginAttempts, passwordResets } from '../db/schema/index.js';
import { isUniqueViolation } from '../db/errors.js';
import type { AppDatabase } from '../db/types.js';
import { AppError } from '../lib/errors.js';
import { newId } from '../lib/ids.js';
import { recordAudit, type AuditEntry } from './audit.service.js';
import type { Mailer } from './mailer.js';
import { burnPasswordCheck, hashPassword, verifyPassword } from './passwords.js';
import type { AdminRole } from './permissions.js';
import {
  createSession,
  deleteAllSessions,
  deleteOtherSessions,
  deleteSessionByToken,
} from './session.service.js';
import { generateToken, sha256 } from './tokens.js';

/** Login throttle: 5 failures per (ip, email) in a rolling 15 minute window. */
const MAX_FAILED_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
/** Attempt rows are kept one day; longer than any lockout, short enough to limit PII. */
const ATTEMPT_RETENTION_MS = 24 * 60 * 60 * 1000;
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;

/** One message for every credential failure; never hint at which half was wrong. */
const INVALID_CREDENTIALS_MESSAGE = 'Invalid email or password.';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  avatar?: string;
}

interface AdminRow {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  avatar: string | null;
  isActive: boolean;
  passwordHash: string;
}

export function toAdminUser(admin: {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  avatar: string | null;
}): AdminUser {
  return {
    id: admin.id,
    name: admin.name,
    email: admin.email,
    role: admin.role,
    // Undefined is dropped by the JSON serialiser, matching `avatar?: string`.
    avatar: admin.avatar ?? undefined,
  };
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function invalidCredentials(): AppError {
  return new AppError(401, 'INVALID_CREDENTIALS', INVALID_CREDENTIALS_MESSAGE);
}

function invalidResetToken(): AppError {
  return new AppError(
    400,
    'INVALID_RESET_TOKEN',
    'This password reset link is invalid or has expired.',
  );
}

/** Audit entries that do not accompany another write still get their own transaction. */
async function recordEvent(db: AppDatabase, entry: AuditEntry): Promise<void> {
  await db.transaction(async (tx) => {
    await recordAudit(tx, entry);
  });
}

async function findAdminByEmail(
  db: AppDatabase,
  emailLower: string,
): Promise<AdminRow | undefined> {
  const [admin] = await db
    .select({
      id: admins.id,
      name: admins.name,
      email: admins.email,
      role: admins.role,
      avatar: admins.avatar,
      isActive: admins.isActive,
      passwordHash: admins.passwordHash,
    })
    .from(admins)
    .where(sql`lower(${admins.email}) = ${emailLower}`)
    .limit(1);

  return admin;
}

/**
 * Seconds the caller must wait when the (ip, email) pair is locked out, or null
 * when it may try. Counts failures inside the rolling window only, so the
 * lockout lifts by itself without a background job.
 */
async function lockoutRetryAfterSeconds(
  db: AppDatabase,
  emailLower: string,
  ip: string,
  now: Date,
): Promise<number | null> {
  const windowStart = new Date(now.getTime() - ATTEMPT_WINDOW_MS);
  const recentFailures = await db
    .select({ attemptedAt: loginAttempts.attemptedAt })
    .from(loginAttempts)
    .where(
      and(
        eq(loginAttempts.emailLower, emailLower),
        eq(loginAttempts.ip, ip),
        eq(loginAttempts.succeeded, false),
        gte(loginAttempts.attemptedAt, windowStart),
      ),
    )
    .orderBy(asc(loginAttempts.attemptedAt))
    .limit(MAX_FAILED_ATTEMPTS);

  if (recentFailures.length < MAX_FAILED_ATTEMPTS) {
    return null;
  }

  const oldest = recentFailures[0]?.attemptedAt;
  if (!oldest) {
    return null;
  }

  return Math.max(1, Math.ceil((oldest.getTime() + ATTEMPT_WINDOW_MS - now.getTime()) / 1000));
}

/**
 * Records a failed attempt and its audit row atomically, and prunes expired
 * attempt rows while it is already writing.
 */
async function recordFailedLogin(
  db: AppDatabase,
  options: {
    adminId: string | null;
    emailLower: string;
    ip: string;
    reason: 'unknown_email' | 'bad_password' | 'inactive';
    now: Date;
  },
): Promise<void> {
  const retentionCutoff = new Date(options.now.getTime() - ATTEMPT_RETENTION_MS);

  await db.transaction(async (tx) => {
    await tx.insert(loginAttempts).values({
      id: newId(),
      emailLower: options.emailLower,
      ip: options.ip,
      attemptedAt: options.now,
      succeeded: false,
    });

    await tx.delete(loginAttempts).where(lt(loginAttempts.attemptedAt, retentionCutoff));

    await recordAudit(tx, {
      adminId: options.adminId,
      action: 'auth.login_failed',
      entity: 'admin',
      entityId: options.adminId ?? 'unknown',
      meta: { reason: options.reason },
    });
  });
}

export interface LoginResult {
  token: string;
  expiresAt: Date;
  admin: AdminUser;
}

/**
 * Verifies credentials and issues a session. Every failure path costs one
 * argon2 verification (a dummy hash for unknown emails) and returns the same
 * body, so neither timing nor text reveals whether the account exists.
 */
export async function login(
  db: AppDatabase,
  options: {
    email: string;
    password: string;
    rememberMe: boolean;
    ip: string;
    now?: Date;
  },
): Promise<LoginResult> {
  const now = options.now ?? new Date();
  const emailLower = normalizeEmail(options.email);

  const retryAfter = await lockoutRetryAfterSeconds(db, emailLower, options.ip, now);
  if (retryAfter !== null) {
    await recordEvent(db, {
      adminId: null,
      action: 'auth.login_failed',
      entity: 'admin',
      entityId: 'unknown',
      meta: { reason: 'locked_out' },
    });
    throw new AppError(
      429,
      'RATE_LIMITED',
      'Too many failed sign-in attempts. Try again later.',
      undefined,
      { 'retry-after': String(retryAfter) },
    );
  }

  const admin = await findAdminByEmail(db, emailLower);

  if (!admin) {
    await burnPasswordCheck(options.password);
    await recordFailedLogin(db, {
      adminId: null,
      emailLower,
      ip: options.ip,
      reason: 'unknown_email',
      now,
    });
    throw invalidCredentials();
  }

  const passwordOk = await verifyPassword(admin.passwordHash, options.password);

  if (!passwordOk || !admin.isActive) {
    await recordFailedLogin(db, {
      adminId: admin.id,
      emailLower,
      ip: options.ip,
      reason: passwordOk ? 'inactive' : 'bad_password',
      now,
    });
    throw invalidCredentials();
  }

  const session = await db.transaction(async (tx) => {
    const created = await createSession(tx, {
      adminId: admin.id,
      rememberMe: options.rememberMe,
      now,
    });

    await tx.insert(loginAttempts).values({
      id: newId(),
      emailLower,
      ip: options.ip,
      attemptedAt: now,
      succeeded: true,
    });

    // Same retention prune as the failure path: successful rows must not
    // accumulate PII indefinitely either.
    await tx
      .delete(loginAttempts)
      .where(lt(loginAttempts.attemptedAt, new Date(now.getTime() - ATTEMPT_RETENTION_MS)));

    await recordAudit(tx, {
      adminId: admin.id,
      action: 'auth.login',
      entity: 'admin',
      entityId: admin.id,
      meta: { rememberMe: options.rememberMe },
    });

    return created;
  });

  return { ...session, admin: toAdminUser(admin) };
}

export async function logout(db: AppDatabase, token: string | undefined): Promise<void> {
  if (!token) {
    return;
  }
  await deleteSessionByToken(db, token);
}

/**
 * Wraps a mailer failure so the route can keep returning the same 200 body
 * (never reveal whether the address exists) while logging the real problem.
 */
export class MailDeliveryError extends Error {
  constructor(cause: unknown) {
    super('Password reset email could not be delivered', { cause });
    this.name = 'MailDeliveryError';
  }
}

/**
 * Always resolves. Callers return the same 200 body whether or not the address
 * exists; only an existing, active admin gets a token and an email. Mail
 * failures are the caller's to log (the response must not change).
 */
export async function requestPasswordReset(
  db: AppDatabase,
  mailer: Mailer,
  options: {
    email: string;
    buildResetUrl: (token: string) => string;
    now?: Date;
  },
): Promise<void> {
  const now = options.now ?? new Date();
  const admin = await findAdminByEmail(db, normalizeEmail(options.email));

  if (!admin || !admin.isActive) {
    return;
  }

  const token = generateToken();
  const expiresAt = new Date(now.getTime() + RESET_TOKEN_TTL_MS);

  await db.insert(passwordResets).values({
    id: newId(),
    adminId: admin.id,
    tokenHash: sha256(token),
    expiresAt,
    createdAt: now,
  });

  await mailer.sendPasswordReset({
    to: admin.email,
    resetUrl: options.buildResetUrl(token),
    expiresAt,
  }).catch((error: unknown) => {
    throw new MailDeliveryError(error);
  });
}

/**
 * Consumes a reset token and sets the new password. Claiming the token is a
 * conditional UPDATE inside the transaction, so two concurrent submissions
 * cannot both succeed (single use holds under a race).
 */
export async function resetPassword(
  db: AppDatabase,
  options: { token: string; newPassword: string; now?: Date },
): Promise<void> {
  const now = options.now ?? new Date();

  const [reset] = await db
    .select({ id: passwordResets.id, adminId: passwordResets.adminId })
    .from(passwordResets)
    .where(
      and(
        eq(passwordResets.tokenHash, sha256(options.token)),
        isNull(passwordResets.usedAt),
        gt(passwordResets.expiresAt, now),
      ),
    )
    .limit(1);

  if (!reset) {
    throw invalidResetToken();
  }

  const passwordHash = await hashPassword(options.newPassword);

  await db.transaction(async (tx) => {
    const claimed = await tx
      .update(passwordResets)
      .set({ usedAt: now })
      .where(and(eq(passwordResets.id, reset.id), isNull(passwordResets.usedAt)))
      .returning({ id: passwordResets.id });

    if (claimed.length === 0) {
      throw invalidResetToken();
    }

    await tx
      .update(admins)
      .set({ passwordHash, updatedAt: now })
      .where(eq(admins.id, reset.adminId));

    await deleteAllSessions(tx, reset.adminId);

    await recordAudit(tx, {
      adminId: reset.adminId,
      action: 'auth.password_change',
      entity: 'admin',
      entityId: reset.adminId,
      meta: { via: 'reset_token' },
    });
  });
}

/**
 * Changes the signed-in operator's password and revokes every other session.
 * The current session is kept so the caller is not signed out by their own
 * action.
 */
export async function changePassword(
  db: AppDatabase,
  options: {
    adminId: string;
    sessionId: string;
    currentPassword: string;
    newPassword: string;
    now?: Date;
  },
): Promise<void> {
  const now = options.now ?? new Date();

  const [admin] = await db
    .select({ id: admins.id, passwordHash: admins.passwordHash })
    .from(admins)
    .where(eq(admins.id, options.adminId))
    .limit(1);

  if (!admin) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
  }

  const currentOk = await verifyPassword(admin.passwordHash, options.currentPassword);
  if (!currentOk) {
    throw new AppError(400, 'INVALID_PASSWORD', 'Current password is incorrect.');
  }

  const passwordHash = await hashPassword(options.newPassword);

  await db.transaction(async (tx) => {
    await tx
      .update(admins)
      .set({ passwordHash, updatedAt: now })
      .where(eq(admins.id, admin.id));

    await deleteOtherSessions(tx, admin.id, options.sessionId);

    await recordAudit(tx, {
      adminId: admin.id,
      action: 'auth.password_change',
      entity: 'admin',
      entityId: admin.id,
      meta: { via: 'self' },
    });
  });
}

/**
 * Updates name and email. Email uniqueness is enforced by the lower(email)
 * index; the violation is translated to a 409 instead of leaking a 500.
 */
export async function updateProfile(
  db: AppDatabase,
  options: { adminId: string; name: string; email: string; now?: Date },
): Promise<AdminUser> {
  const now = options.now ?? new Date();

  try {
    return await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(admins)
        .set({ name: options.name, email: options.email, updatedAt: now })
        .where(eq(admins.id, options.adminId))
        .returning({
          id: admins.id,
          name: admins.name,
          email: admins.email,
          role: admins.role,
          avatar: admins.avatar,
        });

      if (!updated) {
        throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
      }

      await recordAudit(tx, {
        adminId: updated.id,
        action: 'admin.profile_change',
        entity: 'admin',
        entityId: updated.id,
        meta: { fields: ['name', 'email'] },
      });

      return toAdminUser(updated);
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(409, 'EMAIL_TAKEN', 'That email address is already in use.');
    }
    throw error;
  }
}
