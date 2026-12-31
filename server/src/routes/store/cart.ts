import type { FastifyPluginAsync } from "fastify";
import type { SupabaseClient } from "@supabase/supabase-js";
import { quoteSchema } from "../../validators/checkout.js";
import { getSettings } from "../../db/supabase/index.js";
import { quoteCart } from "../../services/checkout.service.js";

interface Options {
  supabase: SupabaseClient;
}

export const storeCartRoutes: FastifyPluginAsync<Options> = async (app, options) => {
  app.post("/cart/quote", async (request, reply) => {
    const body = quoteSchema.parse(request.body);
    return reply.send(await quoteCart(body, options.supabase));
  });

  app.post("/cart/validate", async (request, reply) => {
    const body = quoteSchema.parse(request.body);
    return reply.send(await quoteCart(body, options.supabase));
  });

  app.get("/settings", async (_request, reply) => {
    const settings = await getSettings(options.supabase);
    return reply.send({
      storeName: settings.storeName,
      storeTagline: settings.storeTagline,
      contactEmail: settings.contactEmail,
      contactPhone: settings.contactPhone,
      freeDeliveryThreshold: settings.freeDeliveryThreshold,
      flatShippingFee: settings.flatShippingFee,
      estimatedDeliveryDays: settings.estimatedDeliveryDays,
      enableCOD: settings.enableCOD,
      enableUPI: settings.enableUPI,
      enableCard: settings.enableCard,
      enableNetBanking: settings.enableNetBanking,
    });
  });
};
