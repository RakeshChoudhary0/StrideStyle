import type { FastifyPluginAsync } from "fastify";
import { idParamSchema } from "../../validators/common.js";
import { categoryCreateSchema, categoryUpdateSchema } from "../../validators/category.js";
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from "../../services/category.service.js";

export const adminCategoryRoutes: FastifyPluginAsync = async (app) => {
  const read = app.requireAdmin;
  const write = app.requireRole("manager", "super_admin");

  app.get("/", { preHandler: read }, async (_request, reply) => {
    return reply.send(await listCategories());
  });

  app.post("/", { preHandler: write }, async (request, reply) => {
    const body = categoryCreateSchema.parse(request.body);
    return reply.status(201).send(await createCategory(body));
  });

  app.patch("/:id", { preHandler: write }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const body = categoryUpdateSchema.parse(request.body);
    return reply.send(await updateCategory(id, body));
  });

  app.delete("/:id", { preHandler: write }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    await deleteCategory(id);
    return reply.status(204).send();
  });
};
