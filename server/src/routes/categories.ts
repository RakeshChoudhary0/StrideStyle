import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import type { AppDatabase } from '../db/types.js';
import {
  categoryCreateSchema,
  categoryUpdateSchema,
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from '../services/category.service.js';

export interface CategoryRoutesOptions {
  db: AppDatabase;
}

const idParamsSchema = z.object({ id: z.string().min(1).max(200) });

/**
 * Staff can read categories; manager and above can change them. Permission
 * errors are 403 from requireRole before any body is parsed.
 */
export const categoryRoutes: FastifyPluginAsync<CategoryRoutesOptions> = async (
  app,
  options,
) => {
  const read = app.requireAuth;
  const write = app.requireRole('manager', 'super_admin');

  app.get('/', { preHandler: read }, async (_request, reply) => {
    return reply.send(await listCategories(options.db));
  });

  app.post('/', { preHandler: write }, async (request, reply) => {
    const body = categoryCreateSchema.parse(request.body);
    const category = await createCategory(options.db, body);
    return reply.status(201).send(category);
  });

  app.patch('/:id', { preHandler: write }, async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    const body = categoryUpdateSchema.parse(request.body);
    const category = await updateCategory(options.db, id, body);
    return reply.send(category);
  });

  app.delete('/:id', { preHandler: write }, async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    await deleteCategory(options.db, id);
    return reply.status(204).send();
  });
};
