import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import type { PasswordResetEmail, Mailer } from '../src/auth/mailer.js';
import { hashPassword } from '../src/auth/passwords.js';
import type { AdminRole } from '../src/auth/permissions.js';
import { SESSION_COOKIE } from '../src/auth/session.service.js';
import { sha256 } from '../src/auth/tokens.js';
import type { Env } from '../src/config/env.js';
import { admins, auditLog, loginAttempts, passwordResets, sessions } from '../src/db/schema/index.js';
import { createTestDatabase, truncateAllTables } from './helpers/db.js';

const PASSWORD = 'correct-horse-battery';
const NEW_PASSWORD = 'a-much-longer-new-password';

const testEnv: Env = {
  NODE_ENV: 'test',
  PORT: 4000,
  DATABASE_URL: 'postgres://stride:stride@localhost:5432/stride',
  SESSION_SECRET: 'test-session-secret-with-at-least-32-characters',
  CORS_ORIGIN: ['http://localhost:3000'],
  // Deliberately different from CORS_ORIGIN: the reset link must follow
  // FRONTEND_URL, never the API allowlist.
  FRONTEND_URL: 'https://admin.stride.style',
  COOKIE_SECURE: false,
  UPLOAD_DRIVER: 'local',
  LOG_LEVEL: 'silent',
  SEED_DEMO_USERS: false,
};

const CSRF_HEADERS = { 'x-requested-by': 'stride-admin' };

const ctx = createTestDatabase();
const sentEmails: PasswordResetEmail[] = [];

const mailer: Mailer = {
  async sendPasswordReset(email) {
    sentEmails.push(email);
  },
};

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildApp({
    env: testEnv,
    db: ctx.db,
    dbHealthCheck: async () => ({ up: true }),
    mailer,
  });

  // A route that exists only in tests, so the role guard can be exercised
  // without adding a fake endpoint to the production surface.
  await app.register(async (instance) => {
    instance.get(
      '/api/v1/test/super-admin-only',
      { preHandler: app.requireRole('super_admin') },
      async () => ({ ok: true }),
    );
  });
});

beforeEach(async () => {
  await truncateAllTables(ctx.client);
  sentEmails.length = 0;
});

afterAll(async () => {
  await app.close();
  await ctx.close();
});

async function insertAdmin(options: {
  id?: string;
  email: string;
  role?: AdminRole;
  password?: string;
  isActive?: boolean;
  name?: string;
}): Promise<string> {
  const id = options.id ?? `adm-${options.email}`;

  await ctx.db.insert(admins).values({
    id,
    name: options.name ?? 'Test Operator',
    email: options.email,
    role: options.role ?? 'super_admin',
    passwordHash: await hashPassword(options.password ?? PASSWORD),
    isActive: options.isActive ?? true,
  });

  return id;
}

interface LoginOverrides {
  password?: string;
  rememberMe?: boolean;
  remoteAddress?: string;
  csrf?: boolean;
}

function loginRequest(email: string, overrides: LoginOverrides = {}) {
  return app.inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    headers: overrides.csrf === false ? {} : CSRF_HEADERS,
    payload: {
      email,
      password: overrides.password ?? PASSWORD,
      rememberMe: overrides.rememberMe ?? false,
    },
    remoteAddress: overrides.remoteAddress ?? '203.0.113.10',
  });
}

function sessionCookie(response: {
  cookies: Array<{ name: string; value: string }>;
}): string {
  const cookie = response.cookies.find((entry) => entry.name === SESSION_COOKIE);

  if (!cookie) {
    throw new Error('Login response did not set a session cookie.');
  }

  return `${SESSION_COOKIE}=${cookie.value}`;
}

async function loginAndGetCookie(
  email: string,
  overrides: LoginOverrides = {},
): Promise<string> {
  const response = await loginRequest(email, overrides);
  expect(response.statusCode).toBe(200);
  return sessionCookie(response);
}

function meRequest(cookie: string) {
  return app.inject({
    method: 'GET',
    url: '/api/v1/auth/me',
    headers: { cookie },
  });
}

describe('POST /api/v1/auth/login', () => {
  it('verifies the password with an argon2id hash', async () => {
    const hash = await hashPassword('some-password');
    expect(hash.startsWith('$argon2id$')).toBe(true);
  });

  it('returns the admin and sets an httpOnly session cookie', async () => {
    await insertAdmin({ email: 'Admin@Example.com', role: 'super_admin' });

    const response = await loginRequest('admin@example.com');

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      id: 'adm-Admin@Example.com',
      name: 'Test Operator',
      email: 'Admin@Example.com',
      role: 'super_admin',
    });

    const cookie = response.cookies.find((entry) => entry.name === SESSION_COOKIE);
    expect(cookie).toBeDefined();
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite?.toLowerCase()).toBe('lax');
    expect(cookie?.path).toBe('/');

    // The database holds the hash, never the cookie token itself.
    const [row] = await ctx.db.select({ tokenHash: sessions.tokenHash }).from(sessions);
    expect(row?.tokenHash).toBe(sha256(cookie?.value ?? ''));
    expect(row?.tokenHash).not.toBe(cookie?.value);

    const audit = await ctx.db.select({ action: auditLog.action }).from(auditLog);
    expect(audit.map((entry) => entry.action)).toContain('auth.login');
  });

  it('rejects a wrong password and an unknown email with the same body', async () => {
    await insertAdmin({ email: 'admin@example.com' });

    const wrongPassword = await loginRequest('admin@example.com', { password: 'nope-nope-nope' });
    const unknownEmail = await loginRequest('nobody@example.com');

    const expected = {
      error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' },
    };

    expect(wrongPassword.statusCode).toBe(401);
    expect(unknownEmail.statusCode).toBe(401);
    expect(wrongPassword.json()).toEqual(expected);
    expect(unknownEmail.json()).toEqual(expected);

    const failedLogins = await ctx.db
      .select({ id: auditLog.id })
      .from(auditLog)
      .where(eq(auditLog.action, 'auth.login_failed'));
    expect(failedLogins).toHaveLength(2);

    const attempts = await ctx.db.select({ id: loginAttempts.id }).from(loginAttempts);
    expect(attempts).toHaveLength(2);
  });

  it('rejects an inactive admin with the same message', async () => {
    await insertAdmin({ email: 'disabled@example.com', isActive: false });

    const response = await loginRequest('disabled@example.com');

    expect(response.statusCode).toBe(401);
    expect(response.json().error.code).toBe('INVALID_CREDENTIALS');
  });
});

describe('login throttle', () => {
  it('locks out after five failures and returns Retry-After', async () => {
    await insertAdmin({ email: 'admin@example.com' });

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await loginRequest('admin@example.com', { password: 'wrong-password' });
      expect(response.statusCode).toBe(401);
    }

    const locked = await loginRequest('admin@example.com');

    expect(locked.statusCode).toBe(429);
    expect(locked.json().error.code).toBe('RATE_LIMITED');
    expect(Number(locked.headers['retry-after'])).toBeGreaterThan(0);
    expect(Number(locked.headers['retry-after'])).toBeLessThanOrEqual(15 * 60);

    // Lockout does not add failure rows (otherwise it would renew forever).
    const attempts = await ctx.db.select({ id: loginAttempts.id }).from(loginAttempts);
    expect(attempts).toHaveLength(5);

    // The throttle is per (ip, email), not global.
    const otherIp = await loginRequest('admin@example.com', { remoteAddress: '198.51.100.7' });
    expect(otherIp.statusCode).toBe(200);
  });
});

describe('session lifecycle', () => {
  it('logout destroys the session so the old cookie no longer works', async () => {
    await insertAdmin({ email: 'admin@example.com' });
    const cookie = await loginAndGetCookie('admin@example.com');

    expect((await meRequest(cookie)).statusCode).toBe(200);

    const logout = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/logout',
      headers: { ...CSRF_HEADERS, cookie },
    });

    expect(logout.statusCode).toBe(204);
    expect(logout.body).toBe('');

    const after = await meRequest(cookie);
    expect(after.statusCode).toBe(401);
    expect(after.json().error.code).toBe('UNAUTHORIZED');

    const remaining = await ctx.db.select({ id: sessions.id }).from(sessions);
    expect(remaining).toHaveLength(0);
  });

  it('rejects and deletes an expired session', async () => {
    await insertAdmin({ email: 'admin@example.com' });
    const cookie = await loginAndGetCookie('admin@example.com');

    await ctx.db
      .update(sessions)
      .set({ expiresAt: new Date(Date.now() - 60_000) })
      .where(eq(sessions.adminId, 'adm-admin@example.com'));

    const response = await meRequest(cookie);

    expect(response.statusCode).toBe(401);
    expect(response.json().error.code).toBe('UNAUTHORIZED');

    const remaining = await ctx.db.select({ id: sessions.id }).from(sessions);
    expect(remaining).toHaveLength(0);
  });

  it('rejects a session whose admin was deactivated', async () => {
    const adminId = await insertAdmin({ email: 'admin@example.com' });
    const cookie = await loginAndGetCookie('admin@example.com');

    await ctx.db.update(admins).set({ isActive: false }).where(eq(admins.id, adminId));

    expect((await meRequest(cookie)).statusCode).toBe(401);
  });
});

describe('CSRF guard', () => {
  it('rejects a POST without X-Requested-By', async () => {
    await insertAdmin({ email: 'admin@example.com' });

    const response = await loginRequest('admin@example.com', { csrf: false });

    expect(response.statusCode).toBe(403);
    expect(response.json().error.code).toBe('CSRF');

    // Nothing was created: the request never reached the route.
    const created = await ctx.db.select({ id: sessions.id }).from(sessions);
    expect(created).toHaveLength(0);
  });

  it('allows GET requests without the header', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/auth/me' });
    expect(response.statusCode).toBe(401);
    expect(response.json().error.code).toBe('UNAUTHORIZED');
  });
});

describe('password reset', () => {
  async function requestReset(email: string) {
    return app.inject({
      method: 'POST',
      url: '/api/v1/auth/forgot-password',
      headers: CSRF_HEADERS,
      payload: { email },
    });
  }

  function tokenFromLastEmail(): string {
    const email = sentEmails.at(-1);
    if (!email) {
      throw new Error('No reset email was captured.');
    }
    const token = new URL(email.resetUrl).searchParams.get('token');
    if (!token) {
      throw new Error('Reset email had no token.');
    }
    return token;
  }

  function submitReset(token: string, newPassword = NEW_PASSWORD) {
    return app.inject({
      method: 'POST',
      url: '/api/v1/auth/reset-password',
      headers: CSRF_HEADERS,
      payload: { token, newPassword },
    });
  }

  it('returns the same message for known and unknown emails', async () => {
    await insertAdmin({ email: 'admin@example.com' });

    const known = await requestReset('admin@example.com');
    const unknown = await requestReset('nobody@example.com');

    expect(known.statusCode).toBe(200);
    expect(unknown.statusCode).toBe(200);
    expect(known.json()).toEqual(unknown.json());
    expect(sentEmails).toHaveLength(1);
  });

  it('builds the reset link on FRONTEND_URL at /reset-password with the token', async () => {
    await insertAdmin({ email: 'admin@example.com' });

    expect((await requestReset('admin@example.com')).statusCode).toBe(200);

    const email = sentEmails.at(-1);
    expect(email).toBeDefined();

    const url = new URL(email?.resetUrl ?? '');

    // The dashboard route the SPA serves, not an API path and not CORS_ORIGIN.
    expect(url.origin).toBe(testEnv.FRONTEND_URL);
    expect(url.pathname).toBe('/reset-password');
    expect(url.searchParams.get('token')).toBeTruthy();
    expect(url.origin).not.toBe(testEnv.CORS_ORIGIN[0]);
  });

  it('consumes a reset token once and revokes every session', async () => {
    await insertAdmin({ email: 'admin@example.com' });
    const cookie = await loginAndGetCookie('admin@example.com');

    expect((await requestReset('admin@example.com')).statusCode).toBe(200);
    const token = tokenFromLastEmail();

    const reset = await submitReset(token);
    expect(reset.statusCode).toBe(204);

    // Old session is gone.
    expect((await meRequest(cookie)).statusCode).toBe(401);

    // New password works, old one does not.
    expect((await loginRequest('admin@example.com')).statusCode).toBe(401);
    const fresh = await loginRequest('admin@example.com', { password: NEW_PASSWORD });
    expect(fresh.statusCode).toBe(200);

    const reuse = await submitReset(token);
    expect(reuse.statusCode).toBe(400);
    expect(reuse.json().error.code).toBe('INVALID_RESET_TOKEN');
  });

  it('rejects an unknown token', async () => {
    const response = await submitReset('not-a-real-token');
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('INVALID_RESET_TOKEN');
  });

  it('rejects an expired token', async () => {
    await insertAdmin({ email: 'admin@example.com' });
    await requestReset('admin@example.com');
    const token = tokenFromLastEmail();

    // Expire the stored token directly; the API never accepts a client expiry.
    await ctx.db
      .update(passwordResets)
      .set({ expiresAt: new Date(Date.now() - 60_000) })
      .where(eq(passwordResets.tokenHash, sha256(token)));

    const response = await submitReset(token);
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('INVALID_RESET_TOKEN');
  });
});

describe('POST /api/v1/auth/change-password', () => {
  it('revokes other sessions but keeps the current one', async () => {
    await insertAdmin({ email: 'admin@example.com' });
    const current = await loginAndGetCookie('admin@example.com');
    const other = await loginAndGetCookie('admin@example.com');

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/change-password',
      headers: { ...CSRF_HEADERS, cookie: current },
      payload: { currentPassword: PASSWORD, newPassword: NEW_PASSWORD },
    });

    expect(response.statusCode).toBe(204);
    expect((await meRequest(current)).statusCode).toBe(200);
    expect((await meRequest(other)).statusCode).toBe(401);

    const relogin = await loginRequest('admin@example.com', { password: NEW_PASSWORD });
    expect(relogin.statusCode).toBe(200);

    const audit = await ctx.db
      .select({ id: auditLog.id })
      .from(auditLog)
      .where(eq(auditLog.action, 'auth.password_change'));
    expect(audit).toHaveLength(1);
  });

  it('rejects a wrong current password', async () => {
    await insertAdmin({ email: 'admin@example.com' });
    const cookie = await loginAndGetCookie('admin@example.com');

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/change-password',
      headers: { ...CSRF_HEADERS, cookie },
      payload: { currentPassword: 'not-the-password', newPassword: NEW_PASSWORD },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('INVALID_PASSWORD');
  });

  it('enforces the server-side minimum length of 10', async () => {
    await insertAdmin({ email: 'admin@example.com' });
    const cookie = await loginAndGetCookie('admin@example.com');

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/change-password',
      headers: { ...CSRF_HEADERS, cookie },
      payload: { currentPassword: PASSWORD, newPassword: 'short1234' },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('VALIDATION_ERROR');
  });
});

describe('PATCH /api/v1/auth/profile', () => {
  it('updates name and email and writes an audit row', async () => {
    await insertAdmin({ email: 'admin@example.com' });
    const cookie = await loginAndGetCookie('admin@example.com');

    const response = await app.inject({
      method: 'PATCH',
      url: '/api/v1/auth/profile',
      headers: { ...CSRF_HEADERS, cookie },
      payload: { name: 'Renamed Operator', email: 'renamed@example.com' },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      name: 'Renamed Operator',
      email: 'renamed@example.com',
    });

    const audit = await ctx.db
      .select({ id: auditLog.id })
      .from(auditLog)
      .where(eq(auditLog.action, 'admin.profile_change'));
    expect(audit).toHaveLength(1);
  });

  it('rejects an email another admin already uses, ignoring case', async () => {
    await insertAdmin({ email: 'admin@example.com' });
    await insertAdmin({ email: 'taken@example.com', id: 'adm-2', role: 'staff' });
    const cookie = await loginAndGetCookie('admin@example.com');

    const response = await app.inject({
      method: 'PATCH',
      url: '/api/v1/auth/profile',
      headers: { ...CSRF_HEADERS, cookie },
      payload: { name: 'Test Operator', email: 'TAKEN@example.com' },
    });

    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe('EMAIL_TAKEN');
  });
});

describe('role guard', () => {
  it('returns 403 for a role outside the allowlist', async () => {
    await insertAdmin({ email: 'staff@example.com', role: 'staff' });
    await insertAdmin({ email: 'boss@example.com', role: 'super_admin', id: 'adm-boss' });

    const staffCookie = await loginAndGetCookie('staff@example.com');
    const bossCookie = await loginAndGetCookie('boss@example.com');

    const forbidden = await app.inject({
      method: 'GET',
      url: '/api/v1/test/super-admin-only',
      headers: { cookie: staffCookie },
    });
    expect(forbidden.statusCode).toBe(403);
    expect(forbidden.json().error.code).toBe('FORBIDDEN');

    const allowed = await app.inject({
      method: 'GET',
      url: '/api/v1/test/super-admin-only',
      headers: { cookie: bossCookie },
    });
    expect(allowed.statusCode).toBe(200);
    expect(allowed.json()).toEqual({ ok: true });
  });

  it('returns 401 without a session', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/test/super-admin-only',
    });
    expect(response.statusCode).toBe(401);
  });
});

describe('role matrix', () => {
  it('keeps the tiers cumulative', async () => {
    const { can, permissionsFor } = await import('../src/auth/permissions.js');

    for (const permission of permissionsFor('staff')) {
      expect(can('manager', permission)).toBe(true);
      expect(can('super_admin', permission)).toBe(true);
    }

    for (const permission of permissionsFor('manager')) {
      expect(can('super_admin', permission)).toBe(true);
    }

    expect(can('staff', 'orders:update_status')).toBe(true);
    expect(can('staff', 'settings:manage')).toBe(false);
    expect(can('manager', 'coupons:manage')).toBe(true);
    expect(can('manager', 'admins:manage')).toBe(false);
    expect(can('super_admin', 'audit:read')).toBe(true);
  });
});
