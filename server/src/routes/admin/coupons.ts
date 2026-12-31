import type { FastifyPluginAsync } from "fastify";
import { idParamSchema } from "../../validators/common.js";
import { couponCreateSchema, couponUpdateSchema } from "../../validators/coupon.js";
import {
  createCoupon,
  deleteCoupon,
  listCoupons,
  updateCoupon,
} from "../../services/coupon.service.js";

export const adminCouponRoutes: FastifyPluginAsync = async (app) => {
  const read = app.requireAdmin;
  const write = app.requireRole("manager", "super_admin");

  app.get("/", { preHandler: read }, async (_request, reply) => {
    return reply.send(await listCoupons());
  });

  app.post("/", { preHandler: write }, async (request, reply) => {
    const body = couponCreateSchema.parse(request.body);
    return reply.status(201).send(await createCoupon(body));
  });

  app.patch("/:id", { preHandler: write }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const body = couponUpdateSchema.parse(request.body);
    return reply.send(await updateCoupon(id, body));
  });

  app.delete("/:id", { preHandler: write }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    await deleteCoupon(id);
    return reply.status(204).send();
  });
};
