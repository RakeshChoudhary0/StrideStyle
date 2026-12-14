import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from './schema/index.js';

/** The drizzle database handle every service receives. */
export type AppDatabase = PostgresJsDatabase<typeof schema>;

/** Callback argument of `db.transaction`: services use it for multi-row writes. */
export type AppTransaction = Parameters<Parameters<AppDatabase['transaction']>[0]>[0];
