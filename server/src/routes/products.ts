import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { AppDatabase } from '../db/types.js';
import {
  bulkUpdateProducts,
  bulkUpdateSchema,
  createProduct,
  deleteProduct,
  duplicateProduct,
  getProductGroup,
  listProducts,
  productFiltersSchema,
  saveProductSchema,
  setProductFeatured,
  setProductStatus,
  updateProduct,
} from '../services/product.service.js';

export interface ProductRoutesOptions {
  db: AppDatabase;
}

const idParamsSchema = z.object({ id: z.string().min(1).max(200) });

const featuredBodySchema = z.object({ isFeatured: z.boolean() });

const statusBodySchema = z.object({
  status: z.enum(['published', 'draft', 'archived']),
});

function actorId(request: FastifyRequest): string | null {
  // Every write route sits behind requireRole, so auth is present.
  return request.auth?.admin.id ?? null;
}

/**
 * Staff can read the catalog; manager and above can change it.
 */
export const productRoutes: FastifyPluginAsync<ProductRoutesOptions> = async (
  app,
  options,
) => {
  const read = app.requireAuth;
  const write = app.requireRole('manager', 'super_admin');

  app.get('/', { preHandler: read }, async (request, reply) => {
    const filters = productFiltersSchema.parse(request.query);
    return reply.send(await listProducts(options.db, filters));
  });

  app.get('/:id', { preHandler: read }, async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    return reply.send(await getProductGroup(options.db, id));
  });

  app.post('/', { preHandler: write }, async (request, reply) => {
    const body = saveProductSchema.parse(request.body);
    const product = await createProduct(options.db, body, actorId(request));
    return reply.status(201).send(product);
  });

  app.put('/:id', { preHandler: write }, async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    const body = saveProductSchema.parse(request.body);
    const product = await updateProduct(options.db, id, body, actorId(request));
    return reply.send(product);
  });

  app.delete('/:id', { preHandler: write }, async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    await deleteProduct(options.db, id);
    return reply.status(204).send();
  });

  app.post('/:id/duplicate', { preHandler: write }, async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    const copy = await duplicateProduct(options.db, id, actorId(request));
    return reply.status(201).send(copy);
  });

  app.patch('/:id/featured', { preHandler: write }, async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    const body = featuredBodySchema.parse(request.body);
    await setProductFeatured(options.db, id, body.isFeatured);
    return reply.status(204).send();
  });

  app.patch('/:id/status', { preHandler: write }, async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    const body = statusBodySchema.parse(request.body);
    await setProductStatus(options.db, id, body.status);
    return reply.status(204).send();
  });

  app.post('/bulk', { preHandler: write }, async (request, reply) => {
    const body = bulkUpdateSchema.parse(request.body);
    await bulkUpdateProducts(options.db, body);
    return reply.status(204).send();
  });
};
