import type { FastifyPluginAsync } from "fastify";
import { storeProductQuerySchema } from "../../validators/product.js";
import { slugParamSchema } from "../../validators/common.js";
import { getStoreProductDetail, listStoreProducts } from "../../services/catalog.service.js";

export const storeProductRoutes: FastifyPluginAsync = async (app) => {
  app.get("/products", async (request, reply) => {
    const query = storeProductQuerySchema.parse(request.query ?? {});
    return reply.send(await listStoreProducts(query));
  });

  app.get("/products/:slug", async (request, reply) => {
    const { slug } = slugParamSchema.parse(request.params);
    return reply.send(await getStoreProductDetail(decodeURIComponent(slug)));
  });
};
