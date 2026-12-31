import type { FastifyPluginAsync } from "fastify";
import type { Env } from "../../config/env.js";
import { idParamSchema } from "../../validators/common.js";
import {
  bulkProductSchema,
  featuredBodySchema,
  productFiltersSchema,
  saveProductSchema,
  statusBodySchema,
} from "../../validators/product.js";
import {
  bulkUpdateProducts,
  createProduct,
  deleteProduct,
  duplicateProduct,
  getProductGroup,
  listProducts,
  setProductFeatured,
  setProductStatus,
  updateProduct,
} from "../../services/product.service.js";

interface Options {
  env: Env;
}

export const adminProductRoutes: FastifyPluginAsync<Options> = async (app, options) => {
  const read = app.requireAdmin;
  const write = app.requireRole("manager", "super_admin");

  app.get("/", { preHandler: read }, async (request, reply) => {
    const filters = productFiltersSchema.parse(request.query ?? {});
    return reply.send(await listProducts(filters, options.env.LOW_STOCK_THRESHOLD));
  });

  app.get("/:id", { preHandler: read }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    return reply.send(await getProductGroup(id));
  });

  app.post("/", { preHandler: write }, async (request, reply) => {
    const body = saveProductSchema.parse(request.body);
    return reply.status(201).send(await createProduct(body));
  });

  app.put("/:id", { preHandler: write }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const body = saveProductSchema.parse(request.body);
    return reply.send(await updateProduct(id, body));
  });

  app.delete("/:id", { preHandler: write }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    await deleteProduct(id);
    return reply.status(204).send();
  });

  app.post("/:id/duplicate", { preHandler: write }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    return reply.status(201).send(await duplicateProduct(id));
  });

  app.patch("/:id/featured", { preHandler: write }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const body = featuredBodySchema.parse(request.body);
    await setProductFeatured(id, body.isFeatured);
    return reply.status(204).send();
  });

  app.patch("/:id/status", { preHandler: write }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const body = statusBodySchema.parse(request.body);
    await setProductStatus(id, body.status);
    return reply.status(204).send();
  });

  app.post("/bulk", { preHandler: write }, async (request, reply) => {
    const body = bulkProductSchema.parse(request.body);
    await bulkUpdateProducts(body.ids, body.action);
    return reply.status(204).send();
  });
};
