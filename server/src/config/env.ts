import { loadEnvFile } from 'node:process';
import { z } from 'zod';

/**
 * Every environment variable the API needs, validated once at startup.
 * Add new variables here *and* to .env.example; nothing else may read
 * process.env directly.
 */

const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;

/**
 * z.coerce.boolean() is not usable here: it treats the string "false" as true.
 * Env values are strings, so accept only the literal "true"/"false".
 */
const booleanFromString = (defaultValue: 'true' | 'false') =>
  z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .default(defaultValue)
    .transform((value) => value === true || value === 'true');

const postgresUrl = z.string().refine((value) => /^postgres(ql)?:\/\//.test(value), {
  message: 'must be a postgres:// or postgresql:// connection string',
});

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65_535).default(4000),
    DATABASE_URL: postgresUrl,
    /**
     * Dedicated database for the Vitest suite. Required when NODE_ENV=test.
     * No code path falls back to DATABASE_URL, so a test run can never write
     * to the development database.
     */
    DATABASE_URL_TEST: postgresUrl.optional(),
    SESSION_SECRET: z.string().min(32, {
      message: 'must be at least 32 characters long',
    }),
    CORS_ORIGIN: z
      .string()
      .default('http://localhost:3000')
      .transform((value) =>
        value
          .split(',')
          .map((origin) => origin.trim())
          .filter((origin) => origin.length > 0),
      ),
    /**
     * Public origin of the admin dashboard. Reset emails link here, so it must
     * be the origin the browser actually loads the app from. Kept separate from
     * CORS_ORIGIN: the allowlist may hold extra origins (e.g. a preview host),
     * and the API host is not where the reset page lives.
     */
    FRONTEND_URL: z.string().url().default('http://localhost:3000'),
    COOKIE_SECURE: booleanFromString('false'),
    UPLOAD_DRIVER: z.enum(['local', 's3']).default('local'),
    LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),
    /**
     * Seed-only variables. Optional so the API can boot without them; the seed
     * script refuses to run unless an admin email and a 12+ character password
     * are present.
     */
    SEED_ADMIN_EMAIL: z.string().email().optional(),
    SEED_ADMIN_PASSWORD: z.string().min(1).optional(),
    SEED_DEMO_USERS: booleanFromString('false'),
  })
  .superRefine((value, ctx) => {
    if (!value.DATABASE_URL_TEST) {
      if (value.NODE_ENV === 'test') {
        ctx.addIssue({
          code: 'custom',
          path: ['DATABASE_URL_TEST'],
          message: 'is required when NODE_ENV=test',
        });
      }
      return;
    }

    if (value.DATABASE_URL_TEST === value.DATABASE_URL) {
      ctx.addIssue({
        code: 'custom',
        path: ['DATABASE_URL_TEST'],
        message: 'must differ from DATABASE_URL; tests must never touch the development database',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

export class EnvValidationError extends Error {
  readonly issues: string[];

  constructor(issues: string[]) {
    super(
      [
        'Invalid server environment configuration:',
        ...issues.map((issue) => `  - ${issue}`),
        '',
        'See server/.env.example for the full list of variables.',
      ].join('\n'),
    );
    this.name = 'EnvValidationError';
    this.issues = issues;
  }
}

let envFileLoaded = false;

/**
 * Loads server/.env when present. A missing file is fine (production supplies
 * real environment variables); a malformed file is not, so that error escapes.
 */
function loadDotEnvFile(): void {
  if (envFileLoaded) {
    return;
  }
  envFileLoaded = true;

  try {
    loadEnvFile();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return;
    }
    throw error;
  }
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  if (source === process.env) {
    loadDotEnvFile();
  }

  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    throw new EnvValidationError(
      parsed.error.issues.map((issue) => {
        const path = issue.path.map(String).join('.') || '(root)';
        return `${path}: ${issue.message}`;
      }),
    );
  }

  return parsed.data;
}
