import { afterAll, afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import type { Env } from '../src/config/env.js';
import type { DbHealth } from '../src/db/client.js';
import { createTestDatabase } from './helpers/db.js';

const testEnv: Env = {
  NODE_ENV: 'test',
  PORT: 4000,
  DATABASE_URL: 'postgres://stride:stride@localhost:5432/stride',
  SESSION_SECRET: 'test-session-secret-with-at-least-32-characters',
  CORS_ORIGIN: ['http://localhost:3000'],
  FRONTEND_URL: 'http://localhost:3000',
  COOKIE_SECURE: false,
  UPLOAD_DRIVER: 'local',
  LOG_LEVEL: 'silent',
  SEED_DEMO_USERS: false,
};

let app: FastifyInstance | undefined;
const db = createTestDatabase();

afterEach(async () => {
  await app?.close();
  app = undefined;
});

afterAll(async () => {
  await db.close();
});

async function startApp(dbHealth: DbHealth = { up: true }): Promise<FastifyInstance> {
  app = await buildApp({
    env: testEnv,
    db: db.db,
    dbHealthCheck: async () => dbHealth,
  });
  return app;
}

describe('GET /api/v1/health', () => {
  it('returns 200 with the database status', async () => {
    const server = await startApp({ up: true });

    const response = await server.inject({ method: 'GET', url: '/api/v1/health' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok', db: 'up' });
  });

  it('reports db "down" instead of failing when the database is unreachable', async () => {
    const server = await startApp({ up: false, error: 'connect ECONNREFUSED' });

    const response = await server.inject({ method: 'GET', url: '/api/v1/health' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok', db: 'down' });
  });
});

describe('unknown route', () => {
  it('returns 404 in the error envelope', async () => {
    const server = await startApp();

    const response = await server.inject({ method: 'GET', url: '/api/v1/nope' });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: expect.any(String),
      },
    });
  });
});
