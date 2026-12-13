import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    globalSetup: ['tests/global-setup.ts'],
    // All test files share one database; run them one at a time so the
    // truncate-between-tests helper cannot wipe another file's fixtures.
    fileParallelism: false,
    clearMocks: true,
    restoreMocks: true,
  },
});
