import postgres from 'postgres';

export type Database = ReturnType<typeof postgres>;

export interface DbHealth {
  up: boolean;
  /** Message from the failed probe, for logs only. Never sent to clients. */
  error?: string;
}

export type DbHealthCheck = () => Promise<DbHealth>;

export function createDatabase(url: string): Database {
  return postgres(url, {
    max: 10,
    idle_timeout: 20,
    connect_timeout: 10,
  });
}

/** Probe used by GET /health: the only query the API runs so far. */
export function createDbHealthCheck(db: Database): DbHealthCheck {
  return async () => {
    try {
      await db`select 1`;
      return { up: true };
    } catch (error) {
      return {
        up: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  };
}
