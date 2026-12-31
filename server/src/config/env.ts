import { loadEnvFile } from "node:process";
import { z } from "zod";

/**
 * Every environment variable the API reads, validated once at startup.
 * Nothing else reads process.env directly.
 */

const boolFromString = (defaultValue: "true" | "false") =>
  z
    .union([z.boolean(), z.enum(["true", "false"])])
    .default(defaultValue)
    .transform((value) => value === true || value === "true");

const listFromCsv = (defaultValue: string) =>
  z
    .string()
    .default(defaultValue)
    .transform((value) =>
      value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    );

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65_535).default(4000),
  HOST: z.string().default("0.0.0.0"),
  CORS_ORIGINS: listFromCsv("http://localhost:3000"),
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(120),
  RATE_LIMIT_WINDOW: z.string().default("1 minute"),

  MONGODB_URI: z
    .string()
    .refine((value) => /^mongodb(\+srv)?:\/\//.test(value), {
      message: "must start with mongodb:// or mongodb+srv://",
    }),

  SUPABASE_URL: z.string().url(),
  SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),

  ADMIN_EMAIL: z.string().email(),
  ADMIN_PASSWORD: z.string().min(8, "must be at least 8 characters"),
  ADMIN_JWT_SECRET: z.string().min(32, "must be at least 32 characters"),
  ADMIN_JWT_EXPIRES_IN: z.string().default("12h"),

  // Customer auth (server-issued). Separate secret from admin JWT.
  CUSTOMER_JWT_SECRET: z.string().min(32, "must be at least 32 characters"),
  CUSTOMER_JWT_EXPIRES_IN: z.string().default("15m"),
  CUSTOMER_REFRESH_EXPIRES_DAYS: z.coerce.number().int().min(1).default(30),

  // Google OAuth 2.0 / OIDC (optional; Google sign-in disabled when unset).
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_REDIRECT_URI: z.string().url().optional(),

  UPLOAD_DRIVER: z.enum(["r2", "cloudinary"]).default("r2"),
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET: z.string().optional(),
  R2_PUBLIC_URL: z.string().url().optional(),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  CLOUDINARY_FOLDER: z.string().default("stridestyle"),

  PAYMENTS_PROVIDER: z.enum(["razorpay", "stripe", "cod"]).default("razorpay"),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),

  FRONTEND_URL: z.string().url().default("http://localhost:3000"),
  LOW_STOCK_THRESHOLD: z.coerce.number().int().min(0).default(5),

  // OTP email delivery (Resend). Without a key, development logs the code.
  RESEND_API_KEY: z.string().optional(),
  OTP_FROM_EMAIL: z.string().default("Stride Style <onboarding@resend.dev>"),
  OTP_DEV_MODE: boolFromString("false"),
});

export type Env = z.infer<typeof envSchema>;

export class EnvValidationError extends Error {
  readonly issues: string[];

  constructor(issues: string[]) {
    super(
      [
        "Invalid server environment configuration:",
        ...issues.map((issue) => `  - ${issue}`),
        "",
        "See server/.env.example for the full variable list.",
      ].join("\n"),
    );
    this.name = "EnvValidationError";
    this.issues = issues;
  }
}

let envFileLoaded = false;

function loadDotEnvFile(): void {
  if (envFileLoaded) return;
  envFileLoaded = true;
  try {
    loadEnvFile();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    throw error;
  }
}

export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    throw new EnvValidationError(
      parsed.error.issues.map((issue) => {
        const path = issue.path.map(String).join(".") || "(root)";
        return `${path}: ${issue.message}`;
      }),
    );
  }
  return parsed.data;
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  if (source === process.env) loadDotEnvFile();
  return parseEnv(source);
}
