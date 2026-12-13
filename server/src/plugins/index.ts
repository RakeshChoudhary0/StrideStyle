import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import type { FastifyInstance } from 'fastify';
import type { Env } from '../config/env.js';

const RATE_LIMIT_MAX = 300;
const RATE_LIMIT_WINDOW = '1 minute';
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/**
 * An explicit allowlist is the default. "*" reflects the request origin
 * instead (needed for local device testing); that must never reach production.
 */
export function resolveCorsOrigins(allowlist: string[]): string[] | true {
  return allowlist.includes('*') ? true : allowlist;
}

export async function registerPlugins(app: FastifyInstance, env: Env): Promise<void> {
  await app.register(helmet);

  await app.register(cors, {
    origin: resolveCorsOrigins(env.CORS_ORIGIN),
    credentials: true,
  });

  // Global ceiling; per-route overrides come with the endpoints that need them.
  await app.register(rateLimit, {
    max: RATE_LIMIT_MAX,
    timeWindow: RATE_LIMIT_WINDOW,
  });

  // Cookies are signed with SESSION_SECRET. env.COOKIE_SECURE (set-cookie
  // transport flag) is applied by the auth layer when it starts writing cookies.
  await app.register(cookie, {
    secret: env.SESSION_SECRET,
  });

  // Registered now so upload routes can rely on it later; no route uses it yet.
  await app.register(multipart, {
    limits: {
      fileSize: MAX_UPLOAD_BYTES,
      files: 1,
    },
  });
}
