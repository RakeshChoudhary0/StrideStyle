import { and, eq, ne } from 'drizzle-orm';
import { admins, sessions } from '../db/schema/index.js';
import type { AppDatabase, AppTransaction } from '../db/types.js';
import { newId } from '../lib/ids.js';
import { generateToken, sha256 } from './tokens.js';
import type { AdminRole } from './permissions.js';

export const SESSION_COOKIE = 'stride_sid';
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export const SESSION_TTL_MS = 12 * HOUR_MS;
export const REMEMBER_ME_TTL_MS = 30 * DAY_MS;

/**
 * Sliding refresh writes at most once per interval per session, so a busy
 * dashboard does not turn every request into an UPDATE.
 */
const REFRESH_INTERVAL_MS = 5 * 60 * 1000;

export interface SessionAdmin {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  avatar: string | null;
  isActive: boolean;
}

export interface SessionRecord {
  id: string;
  adminId: string;
  rememberMe: boolean;
  expiresAt: Date;
}

export interface AuthenticatedSession {
  session: SessionRecord;
  admin: SessionAdmin;
}

/** Cookie attributes shared by login, sliding refresh and logout. */
export interface SessionCookieOptions {
  httpOnly: true;
  sameSite: 'lax';
  secure: boolean;
  path: '/';
  expires: Date;
  maxAge: number;
}

export function sessionCookieOptions(secure: boolean, expiresAt: Date): SessionCookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    expires: expiresAt,
    maxAge: Math.max(1, Math.floor((expiresAt.getTime() - Date.now()) / 1000)),
  };
}

export function sessionTtl(rememberMe: boolean): number {
  return rememberMe ? REMEMBER_ME_TTL_MS : SESSION_TTL_MS;
}

/**
 * Issues a session and returns the raw token. Only its SHA-256 reaches the
 * database; the token is placed in the cookie by the route.
 */
export async function createSession(
  tx: AppTransaction,
  options: { adminId: string; rememberMe: boolean; now?: Date },
): Promise<{ token: string; expiresAt: Date }> {
  const now = options.now ?? new Date();
  const token = generateToken();
  const expiresAt = new Date(now.getTime() + sessionTtl(options.rememberMe));

  await tx.insert(sessions).values({
    id: newId(),
    adminId: options.adminId,
    tokenHash: sha256(token),
    rememberMe: options.rememberMe,
    expiresAt,
    createdAt: now,
  });

  return { token, expiresAt };
}

/**
 * Resolves a cookie token to its session and admin. Expired sessions are
 * deleted on sight; inactive admins lose their session immediately.
 */
export async function findSession(
  db: AppDatabase,
  token: string,
  now: Date = new Date(),
): Promise<AuthenticatedSession | null> {
  const [row] = await db
    .select({
      sessionId: sessions.id,
      adminId: sessions.adminId,
      rememberMe: sessions.rememberMe,
      expiresAt: sessions.expiresAt,
      adminName: admins.name,
      adminEmail: admins.email,
      adminRole: admins.role,
      adminAvatar: admins.avatar,
      adminIsActive: admins.isActive,
    })
    .from(sessions)
    .innerJoin(admins, eq(sessions.adminId, admins.id))
    .where(eq(sessions.tokenHash, sha256(token)))
    .limit(1);

  if (!row) {
    return null;
  }

  if (row.expiresAt.getTime() <= now.getTime()) {
    await db.delete(sessions).where(eq(sessions.id, row.sessionId));
    return null;
  }

  if (!row.adminIsActive) {
    await db.delete(sessions).where(eq(sessions.id, row.sessionId));
    return null;
  }

  return {
    session: {
      id: row.sessionId,
      adminId: row.adminId,
      rememberMe: row.rememberMe,
      expiresAt: row.expiresAt,
    },
    admin: {
      id: row.adminId,
      name: row.adminName,
      email: row.adminEmail,
      role: row.adminRole,
      avatar: row.adminAvatar,
      isActive: row.adminIsActive,
    },
  };
}

/**
 * Sliding expiry: returns the new expiry when the session was extended, or null
 * when it was refreshed recently enough that a write would be wasted. The route
 * layer re-issues the cookie with the same expiry so the browser agrees.
 */
export async function touchSession(
  db: AppDatabase,
  session: SessionRecord,
  now: Date = new Date(),
): Promise<Date | null> {
  const ttl = sessionTtl(session.rememberMe);
  const remaining = session.expiresAt.getTime() - now.getTime();

  if (remaining > ttl - REFRESH_INTERVAL_MS) {
    return null;
  }

  const expiresAt = new Date(now.getTime() + ttl);
  await db.update(sessions).set({ expiresAt }).where(eq(sessions.id, session.id));
  return expiresAt;
}

export async function deleteSession(db: AppDatabase, sessionId: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.id, sessionId));
}

/** Logout deletes by the cookie token; the row is found through its hash. */
export async function deleteSessionByToken(db: AppDatabase, token: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
}

/** Used after a password change/reset: every other device is signed out. */
export async function deleteOtherSessions(
  tx: AppTransaction,
  adminId: string,
  keepSessionId: string,
): Promise<void> {
  await tx
    .delete(sessions)
    .where(and(eq(sessions.adminId, adminId), ne(sessions.id, keepSessionId)));
}

export async function deleteAllSessions(tx: AppTransaction, adminId: string): Promise<void> {
  await tx.delete(sessions).where(eq(sessions.adminId, adminId));
}
