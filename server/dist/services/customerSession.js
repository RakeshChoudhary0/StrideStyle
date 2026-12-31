import { getProfile } from "../db/supabase/index.js";
import { createCustomerSession } from "../db/supabase/sessions.js";
import { parseDurationToSeconds, signJwt, randomToken, hashToken } from "../lib/tokens.js";
export function issueSession(env, profile) {
    const accessExpires = parseDurationToSeconds(env.CUSTOMER_JWT_EXPIRES_IN);
    const accessToken = signJwt({ sub: profile.id, email: profile.email, role: "customer" }, env.CUSTOMER_JWT_SECRET, accessExpires);
    const refreshToken = randomToken(48);
    return {
        accessToken,
        refreshToken,
        user: {
            id: profile.id,
            name: profile.name,
            email: profile.email,
            phone: profile.phone,
            isVerified: profile.is_verified,
        },
    };
}
export async function persistRefreshToken(db, env, userId, refreshToken) {
    const expiresAt = new Date(Date.now() + env.CUSTOMER_REFRESH_EXPIRES_DAYS * 86400 * 1000).toISOString();
    await createCustomerSession(db, userId, hashToken(refreshToken), expiresAt);
}
export { getProfile };
