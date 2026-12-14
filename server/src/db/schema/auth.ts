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
import { adminRoleEnum } from './enums.js';

/**
 * Dashboard operators. `password_hash` (argon2) is additive to the task list:
 * an admin table without a credential column cannot support login.
 */
export const admins = pgTable(
  'admins',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: adminRoleEnum('role').notNull().default('staff'),
    avatar: text('avatar'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [uniqueIndex('admins_email_lower_key').on(sql`lower(${table.email})`)],
);

/**
 * Server-side login sessions. Only a hash of the bearer token is stored, so a
 * database leak cannot be replayed as a live session. `remember_me` records
 * which TTL the session was issued with; the sliding refresh uses it to extend
 * expiry without trusting anything from the client.
 */
export const sessions = pgTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    adminId: text('admin_id')
      .notNull()
      .references(() => admins.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    rememberMe: boolean('remember_me').notNull().default(false),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    index('sessions_admin_id_idx').on(table.adminId),
    index('sessions_expires_at_idx').on(table.expiresAt),
  ],
);

/**
 * Durable sign-in throttle. In-memory counters would reset on deploy/restart,
 * which is exactly when a brute-force run would resume, so attempts are rows.
 *
 * Privacy/retention: rows hold the attempted email and client IP. Rows older
 * than 24h are pruned on the next failure (ATTEMPT_RETENTION_MS in
 * auth.service), which keeps the table bounded to the lockout window plus
 * operational headroom. Nothing here is exposed through the API.
 */
export const loginAttempts = pgTable(
  'login_attempts',
  {
    id: text('id').primaryKey(),
    emailLower: text('email_lower').notNull(),
    ip: text('ip').notNull(),
    attemptedAt: timestamp('attempted_at', { withTimezone: true }).notNull().defaultNow(),
    succeeded: boolean('succeeded').notNull().default(false),
  },
  (table) => [
    index('login_attempts_email_ip_time_idx').on(
      table.emailLower,
      table.ip,
      table.attemptedAt,
    ),
    // The retention prune filters on time alone, which the composite index
    // above cannot serve (email is its leading column).
    index('login_attempts_attempted_at_idx').on(table.attemptedAt),
  ],
);

/** One-shot password reset tokens; `used_at` prevents replay. */
export const passwordResets = pgTable(
  'password_resets',
  {
    id: text('id').primaryKey(),
    adminId: text('admin_id')
      .notNull()
      .references(() => admins.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (table) => [index('password_resets_admin_id_idx').on(table.adminId)],
);
