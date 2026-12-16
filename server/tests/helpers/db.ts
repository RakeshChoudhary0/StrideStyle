import postgres from 'postgres';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { loadEnv } from '../../src/config/env.js';
import * as schema from '../../src/db/schema/index.js';

/**
 * Test-database plumbing. Every helper in this file reads DATABASE_URL_TEST and
 * refuses to fall back to DATABASE_URL, so a test run can never write to the
 * development database.
 */

export type TestDatabase = PostgresJsDatabase<typeof schema>;
export type TestClient = ReturnType<typeof postgres>;

export interface TestContext {
  client: TestClient;
  db: TestDatabase;
  close(): Promise<void>;
}

export function getTestDatabaseUrl(): string {
  const env = loadEnv();

  if (!env.DATABASE_URL_TEST) {
    throw new Error(
      'DATABASE_URL_TEST is not set. Add it to server/.env (see server/.env.example).',
    );
  }

  if (env.DATABASE_URL_TEST === env.DATABASE_URL) {
    throw new Error(
      'DATABASE_URL_TEST must point at a different database than DATABASE_URL. Tests never touch the dev database.',
    );
  }

  return env.DATABASE_URL_TEST;
}

export function createTestDatabase(options: { max?: number } = {}): TestContext {
  const client = postgres(getTestDatabaseUrl(), {
    // Concurrency tests need more than one connection; the default stays 1 so
    // ordinary suites cannot accidentally pile up idle sessions.
    max: options.max ?? 1,
    onnotice: () => {
      /* migration notices are noise in test output */
    },
  });

  return {
    client,
    db: drizzle(client, { schema }),
    close: async () => {
      await client.end({ timeout: 5 });
    },
  };
}

/**
 * Clears every public table between tests so files cannot leak state into each
 * other. TRUNCATE ... CASCADE also resets sequences and dependent rows.
 */
export async function truncateAllTables(client: TestClient): Promise<void> {
  const tables = await client.unsafe<{ tablename: string }[]>(
    "select tablename from pg_tables where schemaname = 'public' order by tablename",
  );

  if (tables.length === 0) {
    return;
  }

  const list = tables
    .map(({ tablename }) => `"${tablename.replace(/"/g, '""')}"`)
    .join(', ');

  await client.unsafe(`truncate table ${list} restart identity cascade`);
}
