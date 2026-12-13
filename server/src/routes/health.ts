import type { FastifyPluginAsync } from 'fastify';
import type { DbHealthCheck } from '../db/client.js';

export interface HealthRoutesOptions {
  dbHealthCheck: DbHealthCheck;
}

export const healthRoutes: FastifyPluginAsync<HealthRoutesOptions> = async (app, options) => {
  app.get('/health', async (request, reply) => {
    const db = await options.dbHealthCheck();

    if (!db.up) {
      // `error` (not `err`) so pino logs the message as-is instead of running
      // the Error serializer over a plain string.
      request.log.warn({ error: db.error }, 'database health check failed');
    }

    reply.header('cache-control', 'no-store');
    return reply.send({
      status: 'ok',
      db: db.up ? 'up' : 'down',
    });
  });
};
