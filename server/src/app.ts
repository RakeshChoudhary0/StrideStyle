import { randomUUID } from "node:crypto";
import Fastify, { type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import cookie from "@fastify/cookie";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Env } from "./config/env.js";
import { getSupabase } from "./config/supabase.js";
import { AppError } from "./lib/errors.js";
import { mongoStatus } from "./config/mongo.js";
import {
  registerAdminAuth,
  registerCustomerAuth,
  registerErrorHandler,
  registerRateLimit,
} from "./middleware/index.js";
import { adminAuthRoutes } from "./routes/admin/auth.js";
import { adminProductRoutes } from "./routes/admin/products.js";
import { adminCategoryRoutes } from "./routes/admin/categories.js";
import { adminOrderRoutes } from "./routes/admin/orders.js";
import { adminCustomerRoutes } from "./routes/admin/customers.js";
import { adminInventoryRoutes } from "./routes/admin/inventory.js";
import { adminCouponRoutes } from "./routes/admin/coupons.js";
import { adminSettingsRoutes } from "./routes/admin/settings.js";
import { adminReportRoutes } from "./routes/admin/reports.js";
import { adminUploadRoutes } from "./routes/admin/uploads.js";
import { storeProductRoutes } from "./routes/store/products.js";
import { storeCategoryRoutes } from "./routes/store/categories.js";
import { storeCartRoutes } from "./routes/store/cart.js";
import { storeCheckoutRoutes } from "./routes/store/checkout.js";
import { storeOrderRoutes } from "./routes/store/orders.js";
import { storeAuthRoutes } from "./routes/store/auth.js";
import { storeWebhookRoutes } from "./routes/store/webhooks.js";

export const API_PREFIX = "/api/v1";

export interface BuildAppOptions {
  env: Env;
  /** Injectable for tests; defaults to the service-role client from env. */
  supabase?: SupabaseClient;
}

const REDACT_PATHS = [
  "req.headers.authorization",
  "req.body.password",
  "password",
  "*.password",
  "passwordHash",
  "*.passwordHash",
];

export async function buildApp(options: BuildAppOptions): Promise<FastifyInstance> {
  const { env } = options;
  const supabase = options.supabase ?? getSupabase(env);

  const app = Fastify({
    logger:
      env.NODE_ENV === "test"
        ? false
        : {
            level: "info",
            redact: { paths: REDACT_PATHS, censor: "[REDACTED]" },
            base: { service: "stride-server", env: env.NODE_ENV },
          },
    genReqId: () => randomUUID(),
  });

  await app.register(cors, {
    origin: env.CORS_ORIGINS.includes("*") ? true : env.CORS_ORIGINS,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  });

  await app.register(jwt, {
    secret: env.ADMIN_JWT_SECRET,
    sign: { expiresIn: env.ADMIN_JWT_EXPIRES_IN },
  });

  await registerRateLimit(app, env);
  registerErrorHandler(app);
  await app.register(cookie, { secret: env.CUSTOMER_JWT_SECRET, parseOptions: {} });
  registerAdminAuth(app);
  registerCustomerAuth(app, env, supabase);

  // CSRF protection for cookie-authenticated browser requests.
  app.addHook("preHandler", async (request) => {
    const method = request.method;
    if (!["POST", "PUT", "PATCH", "DELETE"].includes(method)) return;
    const authHeader = request.headers.authorization;
    if (authHeader?.startsWith("Bearer ")) return;
    const cookies = (request as { cookies?: Record<string, string> }).cookies ?? {};
    const csrfCookie = cookies["ss_csrf"];
    if (!csrfCookie) return;
    const headerToken = request.headers["x-csrf-token"];
    if (headerToken !== csrfCookie) {
      throw new AppError(403, "CSRF_INVALID", "Invalid CSRF token.");
    }
  });

  // Public health probe
  app.get(`${API_PREFIX}/health`, async () => ({
    status: "ok",
    mongo: mongoStatus(),
    timestamp: new Date().toISOString(),
  }));

  // ---- Admin API ----
  const adminOptions = { env, supabase };
  await app.register(adminAuthRoutes, { prefix: `${API_PREFIX}/admin/auth`, env });
  await app.register(adminAuthRoutes, { prefix: `${API_PREFIX}/auth`, env });
  await app.register(adminProductRoutes, { prefix: `${API_PREFIX}/admin/products`, env });
  await app.register(adminCategoryRoutes, { prefix: `${API_PREFIX}/admin/categories` });
  await app.register(adminOrderRoutes, { prefix: `${API_PREFIX}/admin/orders`, supabase });
  await app.register(adminCustomerRoutes, { prefix: `${API_PREFIX}/admin/customers`, supabase });
  await app.register(adminInventoryRoutes, { prefix: `${API_PREFIX}/admin/inventory`, supabase });
  await app.register(adminCouponRoutes, { prefix: `${API_PREFIX}/admin/coupons` });
  await app.register(adminSettingsRoutes, { prefix: `${API_PREFIX}/admin/settings`, supabase });
  await app.register(adminReportRoutes, { prefix: `${API_PREFIX}/admin/reports`, supabase });
  await app.register(adminUploadRoutes, { prefix: `${API_PREFIX}/admin/uploads`, env });

  // ---- Storefront API ----
  void adminOptions;
  await app.register(storeProductRoutes, { prefix: `${API_PREFIX}/store` });
  await app.register(storeCategoryRoutes, { prefix: `${API_PREFIX}/store` });
  await app.register(storeCartRoutes, { prefix: `${API_PREFIX}/store`, supabase });
  await app.register(storeCheckoutRoutes, { prefix: `${API_PREFIX}/store`, env, supabase });
  await app.register(storeOrderRoutes, { prefix: `${API_PREFIX}/store`, supabase });
  await app.register(storeAuthRoutes, { prefix: `${API_PREFIX}/store`, env, supabase });
  await app.register(storeWebhookRoutes, { prefix: `${API_PREFIX}/store`, env, supabase });

  return app;
}
