import type { FastifyInstance } from 'fastify';
import { hashPassword } from '../../src/auth/passwords.js';
import type { AdminRole } from '../../src/auth/permissions.js';
import { SESSION_COOKIE } from '../../src/auth/session.service.js';
import { admins } from '../../src/db/schema/index.js';
import type { AppDatabase } from '../../src/db/types.js';

export const TEST_PASSWORD = 'correct-horse-battery';

export const CSRF_HEADERS = { 'x-requested-by': 'stride-admin' };

export interface TestAdmin {
  id: string;
  email: string;
}

export async function insertAdmin(
  db: AppDatabase,
  role: AdminRole,
): Promise<TestAdmin> {
  const admin = { id: `adm-${role}`, email: `${role}@example.com` };

  await db.insert(admins).values({
    id: admin.id,
    name: `${role} operator`,
    email: admin.email,
    role,
    passwordHash: await hashPassword(TEST_PASSWORD),
    isActive: true,
  });

  return admin;
}

/**
 * Real login through the auth routes, so the catalog tests exercise the same
 * session guard production uses instead of hand-forging a cookie.
 */
export async function loginCookie(
  app: FastifyInstance,
  admin: TestAdmin,
): Promise<string> {
  const response = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    headers: CSRF_HEADERS,
    payload: { email: admin.email, password: TEST_PASSWORD },
  });

  if (response.statusCode !== 200) {
    throw new Error(`Login failed with ${response.statusCode}: ${response.body}`);
  }

  const cookie = response.cookies.find((entry) => entry.name === SESSION_COOKIE);
  if (!cookie) {
    throw new Error('Login response did not set a session cookie.');
  }

  return `${SESSION_COOKIE}=${cookie.value}`;
}
