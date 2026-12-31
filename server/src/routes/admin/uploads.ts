import type { FastifyPluginAsync } from "fastify";
import type { Env } from "../../config/env.js";
import { uploadSignSchema } from "../../validators/settings.js";
import { signImageUpload } from "../../services/upload.service.js";

interface Options {
  env: Env;
}

export const adminUploadRoutes: FastifyPluginAsync<Options> = async (app, options) => {
  app.post("/sign", { preHandler: app.requireRole("manager", "super_admin") }, async (request, reply) => {
    const body = uploadSignSchema.parse(request.body);
    return reply.send(await signImageUpload(options.env, body));
  });
};
