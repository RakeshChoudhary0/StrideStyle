import { randomUUID } from 'node:crypto';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { registerAuthGuards } from './auth/guards.js';
import { createConsoleMailer, createUnconfiguredMailer, type Mailer } from './auth/mailer.js';
import { loadEnv, type Env } from './config/env.js';
import type { DbHealthCheck } from './db/client.js';
import type { AppDatabase } from './db/types.js';
import { registerErrorHandler } from './plugins/error-handler.js';
import { registerCsrfProtection } from './plugins/csrf.js';
import { registerPlugins } from './plugins/index.js';
import { authRoutes } from './routes/auth.js';
import { categoryRoutes } from './routes/categories.js';
import { healthRoutes } from './routes/health.js';
import { productRoutes } from './routes/products.js';

export const API_PREFIX = '/api/v1';

export interface BuildAppOptions {
  /** Defaults to loadEnv(). Tests pass a fixed environment. */
  env?: Env;
  /** Database probe for GET /health. Wired in index.ts against the real pool. */
  dbHealthCheck: DbHealthCheck;
  /** Drizzle handle used by services. */
  db: AppDatabase;
  /** Defaults to the console driver; deployments inject a real transport. */
  mailer?: Mailer;
}

/** Fields that must never reach the logs. */
const REDACT_PATHS = [
  'req.headers.cookie',
  'req.headers.authorization',
  'res.headers["set-cookie"]',
  'req.body.password',
  'password',
  '*.password',
  '*.*.password',
  'passwordHash',
  '*.passwordHash',
];

function buildLoggerOptions(env: Env): FastifyServerOptions['logger'] {
  if (env.NODE_ENV === 'test') {
    return false;
  }

  return {
    level: env.LOG_LEVEL,
    redact: {
      paths: REDACT_PATHS,
      censor: '[REDACTED]',
    },
    base: {
      service: 'stride-api',
      env: env.NODE_ENV,
    },
  };
}

/**
 * Builds the Fastify instance without listening, so tests can inject requests.
 * Route registration only: business logic lives in services, not here.
 */
export async function buildApp(options: BuildAppOptions): Promise<FastifyInstance> {
  const env = options.env ?? loadEnv();

  const app = Fastify({
    logger: buildLoggerOptions(env),
    genReqId: () => randomUUID(),
  });

  await registerPlugins(app, env);
  registerErrorHandler(app, env);

  // CSRF first, then decorators, then routes: hooks and decorators must exist
  // before a route can reference them.
  registerCsrfProtection(app);
  registerAuthGuards(app, { db: options.db, cookieSecure: env.COOKIE_SECURE });

  const mailer =
    options.mailer ??
    (env.NODE_ENV === 'production'
      ? createUnconfiguredMailer()
      : createConsoleMailer((message) => app.log.info(message)));

  await app.register(healthRoutes, {
    prefix: API_PREFIX,
    dbHealthCheck: options.dbHealthCheck,
  });

  await app.register(authRoutes, {
    prefix: `${API_PREFIX}/auth`,
    db: options.db,
    mailer,
    dashboardUrl: env.FRONTEND_URL,
    cookieSecure: env.COOKIE_SECURE,
  });

  await app.register(categoryRoutes, {
    prefix: `${API_PREFIX}/categories`,
    db: options.db,
  });

  await app.register(productRoutes, {
    prefix: `${API_PREFIX}/products`,
    db: options.db,
  });

  return app;
}
