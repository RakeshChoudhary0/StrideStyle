import { AppError } from "../lib/errors.js";
import { verifyCustomerToken } from "../services/auth.service.js";
function extractToken(request) {
    const header = request.headers.authorization;
    if (header?.startsWith("Bearer ")) {
        const t = header.slice(7).trim();
        if (t)
            return t;
    }
    const cookieHeader = request.headers.cookie;
    if (cookieHeader) {
        const match = cookieHeader.match(/(?:^|;\\s*)ss_access=([^;]+)/);
        if (match)
            return decodeURIComponent(match[1]);
    }
    return null;
}
export function registerCustomerAuth(app, env, supabase) {
    async function optionalCustomer(request) {
        const token = extractToken(request);
        if (!token)
            return;
        try {
            request.customer = await verifyCustomerToken(env, token);
        }
        catch {
            request.customer = undefined;
        }
    }
    async function requireCustomer(request) {
        const token = extractToken(request);
        if (!token)
            throw new AppError(401, "UNAUTHORIZED", "Please sign in to continue.");
        try {
            request.customer = await verifyCustomerToken(env, token);
        }
        catch {
            throw new AppError(401, "UNAUTHORIZED", "Session expired. Please sign in again.");
        }
    }
    app.decorate("optionalCustomer", optionalCustomer);
    app.decorate("requireCustomer", requireCustomer);
}
