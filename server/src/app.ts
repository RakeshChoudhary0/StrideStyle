import { randomUUID } from 'node:crypto';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { loadEnv, type Env } from './config/env.js';
import type { DbHealthCheck } from './db/client.js';
import { registerErrorHandler } from './plugins/error-handler.js';
import { registerPlugins } from './plugins/index.js';
import { healthRoutes } from './routes/health.js';

export const API_PREFIX = '/api/v1';

export interface BuildAppOptions {
  /** Defaults to loadEnv(). Tests pass a fixed environment. */
  env?: Env;
  /** Database probe for GET /health. Wired in index.ts against the real pool. */
  dbHealthCheck: DbHealthCheck;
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

  await app.register(healthRoutes, {
    prefix: API_PREFIX,
    dbHealthCheck: options.dbHealthCheck,
  });

  return app;
}
