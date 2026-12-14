import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { AppDatabase } from '../db/types.js';
import { AppError } from '../lib/errors.js';
import type { AdminRole } from './permissions.js';
import {
  SESSION_COOKIE,
  findSession,
  sessionCookieOptions,
  touchSession,
  type SessionAdmin,
} from './session.service.js';

export interface AuthContext {
  admin: SessionAdmin;
  sessionId: string;
}

type AuthPreHandler = (request: FastifyRequest, reply: FastifyReply) => Promise<void>;

declare module 'fastify' {
  interface FastifyInstance {
    /** Resolves the session cookie, attaches request.auth, or throws 401. */
    requireAuth: AuthPreHandler;
    /** requireAuth plus an allowlist check; throws 403 for other roles. */
    requireRole: (...roles: AdminRole[]) => AuthPreHandler;
  }

  interface FastifyRequest {
    /** Set by requireAuth / requireRole for the duration of the request. */
    auth?: AuthContext;
  }
}

export interface AuthGuardsOptions {
  db: AppDatabase;
  /** COOKIE_SECURE: only send the session cookie over HTTPS in production. */
  cookieSecure: boolean;
}

function unauthorized(): AppError {
  return new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
}

/**
 * Decorators are registered once on the root instance; routes then declare
 * `preHandler: app.requireAuth` (or app.requireRole(...)) and get both the
 * session lookup and the sliding refresh for free.
 */
export function registerAuthGuards(app: FastifyInstance, options: AuthGuardsOptions): void {
  async function authenticate(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const token = request.cookies?.[SESSION_COOKIE];

    if (!token) {
      throw unauthorized();
    }

    const found = await findSession(options.db, token);

    if (!found) {
      throw unauthorized();
    }

    request.auth = { admin: found.admin, sessionId: found.session.id };

    // Sliding expiry: extend the database row and re-issue the cookie together.
    const expiresAt = await touchSession(options.db, found.session);
    if (expiresAt) {
      reply.setCookie(
        SESSION_COOKIE,
        token,
        sessionCookieOptions(options.cookieSecure, expiresAt),
      );
    }
  }

  function requireRole(...roles: AdminRole[]): AuthPreHandler {
    return async (request, reply) => {
      await authenticate(request, reply);

      const role = request.auth?.admin.role;
      if (!role || !roles.includes(role)) {
        throw new AppError(403, 'FORBIDDEN', 'You do not have access to this resource.');
      }
    };
  }

  app.decorate('requireAuth', authenticate);
  app.decorate('requireRole', requireRole);
}
