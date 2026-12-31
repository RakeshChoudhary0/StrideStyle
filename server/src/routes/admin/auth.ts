import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import type { Env } from "../../config/env.js";
import { adminLoginSchema } from "../../validators/auth.js";
import { verifyAdminCredentials } from "../../services/auth.service.js";

const REMEMBER_ME_EXPIRES = "30d";

interface Options {
  env: Env;
}

export const adminAuthRoutes: FastifyPluginAsync<Options> = async (app, options) => {
  app.post("/login", async (request, reply) => {
    const body = adminLoginSchema.parse(request.body);
    const admin = verifyAdminCredentials(options.env, body.email, body.password);
    const token = app.jwt.sign(
      { sub: admin.id, email: admin.email, name: admin.name, role: admin.role },
      { expiresIn: body.rememberMe ? REMEMBER_ME_EXPIRES : options.env.ADMIN_JWT_EXPIRES_IN },
    );
    return reply.send({ admin, token });
  });

  app.get("/me", { preHandler: app.requireAdmin }, async (request, reply) => {
    return reply.send({ admin: request.admin });
  });

  app.post("/logout", { preHandler: app.requireAdmin }, async (_request, reply) => {
    return reply.send({ ok: true });
  });

  app.get("/health", async (_request, reply) => reply.send({ ok: true }));
};

export const adminAuthIdSchema = z.object({ id: z.string().min(1) });
