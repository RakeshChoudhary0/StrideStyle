import type { FastifyPluginAsync } from "fastify";
import type { SupabaseClient } from "@supabase/supabase-js";
import { settingsUpdateSchema } from "../../validators/settings.js";
import { getStoreSettings, updateStoreSettings } from "../../services/settings.service.js";

interface Options {
  supabase: SupabaseClient;
}

export const adminSettingsRoutes: FastifyPluginAsync<Options> = async (app, options) => {
  const read = app.requireAdmin;
  const write = app.requireRole("manager", "super_admin");

  app.get("/", { preHandler: read }, async (_request, reply) => {
    return reply.send(await getStoreSettings(options.supabase));
  });

  app.patch("/", { preHandler: write }, async (request, reply) => {
    const body = settingsUpdateSchema.parse(request.body);
    return reply.send(await updateStoreSettings(options.supabase, body));
  });
};
