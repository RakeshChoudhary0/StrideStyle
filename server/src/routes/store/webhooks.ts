import type { FastifyPluginAsync } from "fastify";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Env } from "../../config/env.js";
import {
  verifyRazorpaySignature,
  verifyStripeSignature,
} from "../../config/storage.js";
import { applyPaymentWebhook } from "../../services/checkout.service.js";

declare module "fastify" {
  interface FastifyRequest {
    rawBody?: string;
  }
}

interface Options {
  env: Env;
  supabase: SupabaseClient;
}

async function orderIdForProviderOrder(
  supabase: SupabaseClient,
  providerOrderId: string,
): Promise<string | null> {
  const { data } = await supabase
    .from("payments")
    .select("order_id")
    .eq("provider_order_id", providerOrderId)
    .maybeSingle();
  return (data as { order_id?: string } | null)?.order_id ?? null;
}

export const storeWebhookRoutes: FastifyPluginAsync<Options> = async (app, options) => {
  // Webhooks need the exact raw bytes for signature verification.
  app.addContentTypeParser("application/json", { parseAs: "string" }, (request, body, done) => {
    (request as { rawBody?: string }).rawBody = typeof body === "string" ? body : body.toString("utf8");
    try {
      done(null, JSON.parse((request as { rawBody?: string }).rawBody ?? "{}"));
    } catch (error) {
      done(error as Error, undefined);
    }
  });

  app.post("/webhooks/razorpay", async (request, reply) => {
    const secret = options.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret) {
      return reply.status(503).send({ error: { code: "WEBHOOK_NOT_CONFIGURED", message: "Razorpay webhook secret missing." } });
    }
    const signature = String(request.headers["x-razorpay-signature"] ?? "");
    const raw = request.rawBody ?? JSON.stringify(request.body ?? {});
    if (!verifyRazorpaySignature(raw, signature, secret)) {
      return reply.status(400).send({ error: { code: "INVALID_SIGNATURE", message: "Invalid webhook signature." } });
    }

    const body = request.body as {
      event?: string;
      payload?: { payment?: { entity?: { id?: string; order_id?: string; status?: string } } };
    };
    const entity = body.payload?.payment?.entity;
    if (entity?.order_id) {
      const orderId = await orderIdForProviderOrder(options.supabase, entity.order_id);
      if (orderId) {
        if (body.event === "payment.captured" || body.event === "order.paid") {
          await applyPaymentWebhook(options.supabase, orderId, "paid", entity.id, "Razorpay webhook: payment captured.");
        } else if (body.event === "payment.failed") {
          await applyPaymentWebhook(options.supabase, orderId, "failed", entity.id, "Razorpay webhook: payment failed.");
        }
      }
    }
    return reply.send({ received: true });
  });

  app.post("/webhooks/stripe", async (request, reply) => {
    const secret = options.env.STRIPE_WEBHOOK_SECRET;
    if (!secret) {
      return reply.status(503).send({ error: { code: "WEBHOOK_NOT_CONFIGURED", message: "Stripe webhook secret missing." } });
    }
    const signature = String(request.headers["stripe-signature"] ?? "");
    const raw = request.rawBody ?? JSON.stringify(request.body ?? {});
    if (!verifyStripeSignature(raw, signature, secret)) {
      return reply.status(400).send({ error: { code: "INVALID_SIGNATURE", message: "Invalid webhook signature." } });
    }

    const body = request.body as {
      type?: string;
      data?: { object?: { id?: string; metadata?: { orderId?: string } } };
    };
    const orderId = body.data?.object?.metadata?.orderId;
    if (orderId) {
      if (body.type === "payment_intent.succeeded") {
        await applyPaymentWebhook(options.supabase, orderId, "paid", body.data?.object?.id, "Stripe webhook: payment succeeded.");
      } else if (body.type === "payment_intent.payment_failed") {
        await applyPaymentWebhook(options.supabase, orderId, "failed", body.data?.object?.id, "Stripe webhook: payment failed.");
      }
    }
    return reply.send({ received: true });
  });
};
