import { defineConfig } from 'drizzle-kit';
import { loadEnv } from './src/config/env.js';

// drizzle-kit loads this file itself, so it validates DATABASE_URL the same way
// the server does (readable error instead of a confusing connection failure).
const env = loadEnv();

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema/*.ts',
  out: './drizzle',
  dbCredentials: {
    url: env.DATABASE_URL,
  },
  strict: true,
  verbose: true,
});
