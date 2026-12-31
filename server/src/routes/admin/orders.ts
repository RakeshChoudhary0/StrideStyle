import type { FastifyPluginAsync } from "fastify";
import type { SupabaseClient } from "@supabase/supabase-js";
import { idParamSchema } from "../../validators/common.js";
import {
  bulkOrderStatusSchema,
  orderListQuerySchema,
  orderNoteSchema,
  orderReasonSchema,
  orderStatusUpdateSchema,
} from "../../validators/order.js";
import {
  addOrderNote,
  bulkUpdateOrderStatus,
  cancelOrder,
  getOrderDetail,
  listOrderSummaries,
  markOrderPaid,
  refundOrder,
  updateOrderStatus,
} from "../../services/order.service.js";

interface Options {
  supabase: SupabaseClient;
}

export const adminOrderRoutes: FastifyPluginAsync<Options> = async (app, options) => {
  const read = app.requireAdmin;
  const write = app.requireRole("manager", "super_admin");

  app.get("/", { preHandler: read }, async (request, reply) => {
    const filters = orderListQuerySchema.parse(request.query ?? {});
    return reply.send(await listOrderSummaries(options.supabase, filters));
  });

  app.get("/:id", { preHandler: read }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    return reply.send(await getOrderDetail(options.supabase, id));
  });

  app.patch("/:id/status", { preHandler: write }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const body = orderStatusUpdateSchema.parse(request.body);
    return reply.send(
      await updateOrderStatus(options.supabase, id, body.status, body.note, body.trackingNumber),
    );
  });

  app.post("/:id/mark-paid", { preHandler: write }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    return reply.send(await markOrderPaid(options.supabase, id));
  });

  app.post("/:id/notes", { preHandler: write }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const body = orderNoteSchema.parse(request.body);
    return reply.send(await addOrderNote(options.supabase, id, body.note));
  });

  app.post("/:id/cancel", { preHandler: write }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const body = orderReasonSchema.parse(request.body ?? {});
    return reply.send(await cancelOrder(options.supabase, id, body.reason));
  });

  app.post("/:id/refund", { preHandler: write }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const body = orderReasonSchema.parse(request.body ?? {});
    return reply.send(await refundOrder(options.supabase, id, body.reason));
  });

  app.post("/bulk/status", { preHandler: write }, async (request, reply) => {
    const body = bulkOrderStatusSchema.parse(request.body);
    await bulkUpdateOrderStatus(options.supabase, body.ids, body.status);
    return reply.status(204).send();
  });
};
