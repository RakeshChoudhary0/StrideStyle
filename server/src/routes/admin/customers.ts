import type { FastifyPluginAsync } from "fastify";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { idParamSchema } from "../../validators/common.js";
import { getCustomerDetail, listCustomers } from "../../services/customer.service.js";

const querySchema = z.object({
  search: z.string().trim().max(120).optional(),
  verified: z.enum(["all", "verified", "unverified"]).default("all"),
  spendRange: z.enum(["all", "under_5k", "5k_15k", "above_15k"]).default("all"),
});

interface Options {
  supabase: SupabaseClient;
}

export const adminCustomerRoutes: FastifyPluginAsync<Options> = async (app, options) => {
  const read = app.requireAdmin;

  app.get("/", { preHandler: read }, async (request, reply) => {
    const query = querySchema.parse(request.query ?? {});
    return reply.send(await listCustomers(options.supabase, query));
  });

  app.get("/:id", { preHandler: read }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    return reply.send(await getCustomerDetail(options.supabase, id));
  });
};
