import { describe, expect, it } from "vitest";
import { parseEnv, EnvValidationError } from "../src/config/env.js";
import { testEnv } from "./helpers.js";

describe("environment validation", () => {
  it("parses a complete environment", () => {
    const env = parseEnv({
      NODE_ENV: "production",
      PORT: "5000",
      CORS_ORIGINS: "https://a.com, https://b.com",
      MONGODB_URI: "mongodb+srv://user:pass@cluster.example.com/db",
      SUPABASE_URL: "https://abc.supabase.co",
      SUPABASE_ANON_KEY: "anon",
      SUPABASE_SERVICE_ROLE_KEY: "service",
      ADMIN_EMAIL: "admin@stridestyle.in",
      ADMIN_PASSWORD: "super-secret-password",
      ADMIN_JWT_SECRET: "x".repeat(40),
      CUSTOMER_JWT_SECRET: "y".repeat(40),
      UPLOAD_DRIVER: "cloudinary",
      PAYMENTS_PROVIDER: "stripe",
      RATE_LIMIT_MAX: "50",
      LOW_STOCK_THRESHOLD: "8",
    } as NodeJS.ProcessEnv);

    expect(env.PORT).toBe(5000);
    expect(env.CORS_ORIGINS).toEqual(["https://a.com", "https://b.com"]);
    expect(env.UPLOAD_DRIVER).toBe("cloudinary");
    expect(env.RATE_LIMIT_MAX).toBe(50);
    expect(env.LOW_STOCK_THRESHOLD).toBe(8);
  });

  it("reports every missing or invalid variable", () => {
    try {
      parseEnv({
        MONGODB_URI: "http://not-mongo",
        SUPABASE_URL: "not-a-url",
        ADMIN_JWT_SECRET: "short",
      } as NodeJS.ProcessEnv);
      throw new Error("expected parseEnv to throw");
    } catch (error) {
      expect(error).toBeInstanceOf(EnvValidationError);
      const issues = (error as EnvValidationError).issues.join("\n");
      expect(issues).toContain("MONGODB_URI");
      expect(issues).toContain("SUPABASE_URL");
      expect(issues).toContain("ADMIN_JWT_SECRET");
    }
  });

  it("rejects an admin password that is too short", () => {
    const base = testEnv();
    expect(() =>
      parseEnv({
        MONGODB_URI: base.MONGODB_URI,
        SUPABASE_URL: base.SUPABASE_URL,
        SUPABASE_ANON_KEY: base.SUPABASE_ANON_KEY,
        SUPABASE_SERVICE_ROLE_KEY: base.SUPABASE_SERVICE_ROLE_KEY,
        ADMIN_EMAIL: base.ADMIN_EMAIL,
        ADMIN_PASSWORD: "short",
        ADMIN_JWT_SECRET: base.ADMIN_JWT_SECRET,
      } as NodeJS.ProcessEnv),
    ).toThrow(EnvValidationError);
  });
});
