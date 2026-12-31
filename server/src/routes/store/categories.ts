import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { BRANDS, type Brand } from "../../models/mongo/brand.js";
import { listStoreCategories, listStoreProducts } from "../../services/catalog.service.js";

const brandParamSchema = z.object({ brand: z.enum(BRANDS) });

const BRAND_EXPERIENCE: Record<
  Brand,
  {
    name: string;
    slug: string;
    tagline: string;
    description: string;
    focus: string[];
    accent: string;
    heroImage: string;
  }
> = {
  MunkAndMurphy: {
    name: "Munk & Murphy",
    slug: "munkandmurphy",
    tagline: "T-shirts built on weight, drape and print craft.",
    description:
      "Munk & Murphy makes heavyweight graphic and plain tees. Every drop is cut from 240-320 GSM combed cotton with boxy, relaxed fits.",
    focus: ["T-shirts", "Graphic tees", "Oversized tees"],
    accent: "#111118",
    heroImage:
      "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1200&auto=format&fit=crop&q=80",
  },
  CheatXCode: {
    name: "CheatXCode",
    slug: "cheatxcode",
    tagline: "Trousers and trackpants made for movement.",
    description:
      "CheatXCode designs utility cargos, parachute trousers and tapered trackpants with stretch fabrics and technical pockets.",
    focus: ["Trousers", "Trackpants", "Cargos"],
    accent: "#1D4ED8",
    heroImage:
      "https://images.unsplash.com/photo-1551854838-212c50b4c184?w=1200&auto=format&fit=crop&q=80",
  },
};

export const storeCategoryRoutes: FastifyPluginAsync = async (app) => {
  app.get("/categories", async (_request, reply) => {
    return reply.send(await listStoreCategories());
  });

  app.get("/brands/:brand", async (request, reply) => {
    const { brand } = brandParamSchema.parse(request.params);
    const products = await listStoreProducts({ brand, sort: "featured", limit: 100 });
    return reply.send({ brand: BRAND_EXPERIENCE[brand], products });
  });

  app.get("/brands", async (_request, reply) => {
    return reply.send(Object.values(BRAND_EXPERIENCE));
  });
};
