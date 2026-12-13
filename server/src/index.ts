import { buildApp } from './app.js';
import { loadEnv } from './config/env.js';
import { createDatabase, createDbHealthCheck } from './db/client.js';

const SHUTDOWN_SIGNALS = ['SIGINT', 'SIGTERM'] as const;

async function main(): Promise<void> {
  const env = loadEnv();
  const db = createDatabase(env.DATABASE_URL);
  const app = await buildApp({ env, dbHealthCheck: createDbHealthCheck(db) });

  app.addHook('onClose', async () => {
    await db.end({ timeout: 5 });
  });

  for (const signal of SHUTDOWN_SIGNALS) {
    process.once(signal, () => {
      app.log.info({ signal }, 'shutdown signal received');
      void app
        .close()
        .then(() => process.exit(0))
        .catch((error: unknown) => {
          app.log.error({ err: error }, 'failed to shut down cleanly');
          process.exit(1);
        });
    });
  }

  await app.listen({ port: env.PORT, host: '0.0.0.0' });
}

main().catch((error: unknown) => {
  // The logger does not exist yet if configuration was invalid, so this is the
  // one place a plain console write is correct.
  console.error('Failed to start server:', error instanceof Error ? error.message : error);
  process.exit(1);
});
