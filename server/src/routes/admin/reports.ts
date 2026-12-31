import type { FastifyPluginAsync } from "fastify";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getSettings } from "../../db/supabase/index.js";
import { reportRangeSchema } from "../../validators/reports.js";
import { getDashboardStats, getReports } from "../../services/reports.service.js";

const reportsQuerySchema = reportRangeSchema.extend({
  compare: z.enum(["true", "false"]).default("false"),
});

interface Options {
  supabase: SupabaseClient;
}

export const adminReportRoutes: FastifyPluginAsync<Options> = async (app, options) => {
  const read = app.requireAdmin;

  app.get("/dashboard", { preHandler: read }, async (request, reply) => {
    const query = reportRangeSchema.parse(request.query ?? {});
    const settings = await getSettings(options.supabase);
    return reply.send(
      await getDashboardStats(options.supabase, query.range, settings.lowStockThreshold),
    );
  });

  app.get("/", { preHandler: read }, async (request, reply) => {
    const query = reportsQuerySchema.parse(request.query ?? {});
    return reply.send(
      await getReports(options.supabase, query.range, query.compare === "true"),
    );
  });
};
