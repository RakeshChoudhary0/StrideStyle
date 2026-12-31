import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { AppError } from "../lib/errors.js";
import type { AdminPrincipal, AdminRole } from "../services/auth.service.js";

interface AdminJwtPayload {
  sub: string;
  email: string;
  name: string;
  role: AdminRole;
}

type AuthPreHandler = (request: FastifyRequest, reply: FastifyReply) => Promise<void>;

declare module "fastify" {
  interface FastifyInstance {
    requireAdmin: AuthPreHandler;
    requireRole: (...roles: AdminRole[]) => AuthPreHandler;
  }
  interface FastifyRequest {
    admin?: AdminPrincipal;
  }
}

function extractBearer(request: FastifyRequest): string | null {
  const header = request.headers.authorization;
  if (!header?.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

/** Registers admin bearer-token guards. Must run after @fastify/jwt is registered. */
export function registerAdminAuth(app: FastifyInstance): void {
  async function authenticate(request: FastifyRequest): Promise<void> {
    const token = extractBearer(request);
    if (!token) throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
    try {
      const payload = await request.jwtVerify<AdminJwtPayload>();
      request.admin = {
        id: payload.sub,
        email: payload.email,
        name: payload.name,
        role: payload.role,
      };
    } catch {
      throw new AppError(401, "UNAUTHORIZED", "Session expired. Please sign in again.");
    }
  }

  function requireRole(...roles: AdminRole[]): AuthPreHandler {
    return async (request) => {
      await authenticate(request);
      const role = request.admin?.role;
      if (!role || !roles.includes(role)) {
        throw new AppError(403, "FORBIDDEN", "You do not have access to this resource.");
      }
    };
  }

  app.decorate("requireAdmin", authenticate);
  app.decorate("requireRole", requireRole);
}
