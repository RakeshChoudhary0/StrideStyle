import { AppError } from "../lib/errors.js";
function extractBearer(request) {
    const header = request.headers.authorization;
    if (!header?.startsWith("Bearer "))
        return null;
    const token = header.slice(7).trim();
    return token.length > 0 ? token : null;
}
/** Registers admin bearer-token guards. Must run after @fastify/jwt is registered. */
export function registerAdminAuth(app) {
    async function authenticate(request) {
        const token = extractBearer(request);
        if (!token)
            throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
        try {
            const payload = await request.jwtVerify();
            request.admin = {
                id: payload.sub,
                email: payload.email,
                name: payload.name,
                role: payload.role,
            };
        }
        catch {
            throw new AppError(401, "UNAUTHORIZED", "Session expired. Please sign in again.");
        }
    }
    function requireRole(...roles) {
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
