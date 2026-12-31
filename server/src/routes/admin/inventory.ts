import type { FastifyPluginAsync } from "fastify";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSettings } from "../../db/supabase/index.js";
import { inventoryQuerySchema, inventoryUpdateSchema } from "../../validators/reports.js";
import { getInventory, updateStock } from "../../services/inventory.service.js";

interface Options {
  supabase: SupabaseClient;
}

export const adminInventoryRoutes: FastifyPluginAsync<Options> = async (app, options) => {
  const read = app.requireAdmin;
  const write = app.requireRole("manager", "super_admin");

  app.get("/", { preHandler: read }, async (request, reply) => {
    const query = inventoryQuerySchema.parse(request.query ?? {});
    const settings = await getSettings(options.supabase);
    return reply.send(await getInventory(query, settings.lowStockThreshold));
  });

  app.patch("/stock", { preHandler: write }, async (request, reply) => {
    const body = inventoryUpdateSchema.parse(request.body);
    await updateStock(body.variantId, body.size, body.stock);
    return reply.status(204).send();
  });
};
