import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { loadEnv } from '../src/config/env.js';

const MIGRATIONS_FOLDER = fileURLToPath(new URL('../drizzle', import.meta.url));
const KEEPALIVE_DATABASE = 'postgres';

function quoteIdentifier(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

function databaseNameOf(url: string): string {
  return decodeURIComponent(new URL(url).pathname.replace(/^\//, ''));
}

function adminUrlFor(url: string): string {
  const parsed = new URL(url);
  parsed.pathname = `/${KEEPALIVE_DATABASE}`;
  return parsed.toString();
}

/**
 * Runs once before the whole Vitest suite:
 * 1. requires DATABASE_URL_TEST (never DATABASE_URL),
 * 2. creates the test database if it does not exist,
 * 3. drops its public/drizzle schemas so the migration applies to an empty DB,
 * 4. applies drizzle migrations.
 */
export default async function globalSetup(): Promise<void> {
  const env = loadEnv();
  const testUrl = env.DATABASE_URL_TEST;

  if (!testUrl) {
    throw new Error(
      'DATABASE_URL_TEST is required for the test suite. Add it to server/.env (see server/.env.example).',
    );
  }

  if (testUrl === env.DATABASE_URL) {
    throw new Error(
      'DATABASE_URL_TEST must differ from DATABASE_URL. Refusing to touch the development database.',
    );
  }

  const testDatabase = databaseNameOf(testUrl);
  if (!/test/i.test(testDatabase)) {
    throw new Error(
      `Refusing to reset database "${testDatabase}": its name must contain "test" to protect real data.`,
    );
  }

  const admin = postgres(adminUrlFor(testUrl), {
    max: 1,
    onnotice: () => {
      /* "database already exists" chatter is not useful */
    },
  });
  try {
    const existing = await admin.unsafe<{ datname: string }[]>(
      'select datname from pg_database where datname = $1',
      [testDatabase],
    );
    if (existing.length === 0) {
      await admin.unsafe(`create database ${quoteIdentifier(testDatabase)}`);
    }
  } finally {
    await admin.end({ timeout: 5 });
  }

  const client = postgres(testUrl, {
    max: 1,
    onnotice: () => {
      /* "schema does not exist, skipping" is expected on a fresh run */
    },
  });
  try {
    await client.unsafe('drop schema if exists public cascade');
    await client.unsafe('create schema public');
    // Drizzle's journal lives in its own schema; without this, migrate() would
    // consider the migration already applied after the public tables vanish.
    await client.unsafe('drop schema if exists drizzle cascade');

    await migrate(drizzle(client), { migrationsFolder: MIGRATIONS_FOLDER });
  } finally {
    await client.end({ timeout: 5 });
  }
}
