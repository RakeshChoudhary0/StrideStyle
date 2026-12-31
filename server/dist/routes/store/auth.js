import { z } from "zod";
import { idParamSchema } from "../../validators/common.js";
import { customerLoginSchema, customerSignupSchema, googleUrlSchema, otpRequestSchema, otpVerifySchema, refreshSchema, } from "../../validators/auth.js";
import { addressSchema, addressUpdateSchema } from "../../validators/checkout.js";
import { getProfile, getProfileByEmail, } from "../../db/supabase/index.js";
import { createAddress, deleteAddress, listAddresses, updateAddress, } from "../../db/supabase/addresses.js";
import { addFavorite, listFavorites, removeFavorite } from "../../db/supabase/favorites.js";
import { exchangeGoogleCode, getGoogleAuthUrl, hashPassword, loginCustomer, logoutCustomer, refreshCustomerSession, signupCustomer, } from "../../services/auth.service.js";
import { requestOtp, verifyOtpAndSignIn } from "../../services/otp.service.js";
import { randomToken } from "../../lib/tokens.js";
import { buildPkce } from "../../services/auth.service.js";
const favoriteSchema = z.object({ productId: z.string().trim().min(1).max(200) });
const favoriteParamSchema = z.object({ productId: z.string().trim().min(1).max(200) });
const resetPasswordSchema = z.object({
    email: z.string().trim().toLowerCase().email(),
    code: z.string().trim().regex(/^\\d{6}$/),
    newPassword: z.string().min(6).max(100),
});
const ACCESS_COOKIE = "ss_access";
const REFRESH_COOKIE = "ss_refresh";
const CSRF_COOKIE = "ss_csrf";
const OAUTH_STATE_COOKIE = "ss_oauth_state";
const OAUTH_VERIFIER_COOKIE = "ss_oauth_verifier";
function cookieOpts(env, maxAge, httpOnly = true, path = "/") {
    return {
        httpOnly,
        secure: env.NODE_ENV === "production",
        sameSite: "lax",
        path,
        maxAge,
    };
}
function setSessionCookies(reply, env, session) {
    const csrf = randomToken(16);
    reply.setCookie(ACCESS_COOKIE, session.accessToken, cookieOpts(env, 15 * 60));
    reply.setCookie(REFRESH_COOKIE, session.refreshToken, cookieOpts(env, env.CUSTOMER_REFRESH_EXPIRES_DAYS * 86400, true, "/api/v1/store/auth"));
    reply.setCookie(CSRF_COOKIE, csrf, cookieOpts(env, 7 * 86400, false));
}
function clearSessionCookies(reply, env) {
    reply.clearCookie(ACCESS_COOKIE, { path: "/" });
    reply.clearCookie(REFRESH_COOKIE, { path: "/api/v1/store/auth" });
    reply.clearCookie(CSRF_COOKIE, { path: "/" });
}
export const storeAuthRoutes = async (app, options) => {
    const supabase = options.supabase;
    const env = options.env;
    app.post("/auth/signup", async (request, reply) => {
        const body = customerSignupSchema.parse(request.body);
        const result = await signupCustomer(supabase, body);
        let otp = null;
        let otpError = null;
        try {
            otp = await requestOtp(env, supabase, { email: body.email, purpose: "signup" });
        }
        catch (error) {
            otpError = error instanceof Error ? error.message : "Could not send the verification code.";
        }
        return reply.status(201).send({ ...result, otp, otpError });
    });
    app.post("/auth/login", async (request, reply) => {
        const body = customerLoginSchema.parse(request.body);
        const session = await loginCustomer(supabase, env, body);
        setSessionCookies(reply, env, session);
        return reply.send({ session, user: session.user });
    });
    // ---- Email OTP verification ----
    app.post("/auth/otp/request", async (request, reply) => {
        const body = otpRequestSchema.parse(request.body);
        return reply.send(await requestOtp(env, supabase, body));
    });
    app.post("/auth/otp/verify", async (request, reply) => {
        const body = otpVerifySchema.parse(request.body);
        const session = await verifyOtpAndSignIn(env, supabase, body);
        if (body.purpose !== "reset") {
            setSessionCookies(reply, env, session);
        }
        return reply.send({ session, user: session.user });
    });
    // Password reset via OTP
    app.post("/auth/password/reset", async (request, reply) => {
        const body = resetPasswordSchema.parse(request.body);
        const { verifyOtpCode } = await import("../../services/otp.service.js");
        await verifyOtpCode(env, supabase, body.email, "reset", body.code);
        const profile = await getProfileByEmail(supabase, body.email);
        if (!profile)
            throw new (await import("../../lib/errors.js")).AppError(404, "ACCOUNT_NOT_FOUND", "No account found.");
        const hash = await hashPassword(body.newPassword);
        const { setProfilePassword } = await import("../../db/supabase/users.js");
        await setProfilePassword(supabase, profile.id, hash);
        return reply.send({ ok: true });
    });
    // ---- Google Sign-In ----
    app.post("/auth/google/url", async (request, reply) => {
        const body = googleUrlSchema.parse(request.body ?? {});
        const state = randomToken(16);
        const { verifier, challenge } = buildPkce();
        const redirectUri = env.GOOGLE_REDIRECT_URI ?? `${request.protocol}://${request.host}${"/api/v1/store/auth/google/callback"}`;
        const { url } = getGoogleAuthUrl(env, redirectUri, state, challenge);
        reply.setCookie(OAUTH_STATE_COOKIE, state, cookieOpts(env, 10 * 60));
        reply.setCookie(OAUTH_VERIFIER_COOKIE, verifier, cookieOpts(env, 10 * 60));
        if (body.next)
            reply.setCookie("ss_oauth_next", body.next, cookieOpts(env, 10 * 60));
        return reply.send({ url });
    });
    app.get("/auth/google/callback", async (request, reply) => {
        const q = request.query;
        const cookies = request.cookies ?? {};
        const stateCookie = cookies[OAUTH_STATE_COOKIE];
        const verifierCookie = cookies[OAUTH_VERIFIER_COOKIE];
        const redirectBase = env.FRONTEND_URL;
        if (q.error || !q.code || !q.state || q.state !== stateCookie || !verifierCookie) {
            return reply.redirect(`${redirectBase}/auth/callback?error=google_failed`);
        }
        const redirectUri = env.GOOGLE_REDIRECT_URI ?? `${request.protocol}://${request.host}/api/v1/store/auth/google/callback`;
        try {
            const session = await exchangeGoogleCode(env, supabase, q.code, redirectUri, verifierCookie);
            setSessionCookies(reply, env, session);
            reply.clearCookie(OAUTH_STATE_COOKIE, { path: "/" });
            reply.clearCookie(OAUTH_VERIFIER_COOKIE, { path: "/" });
            return reply.redirect(`${redirectBase}/auth/callback?success=1`);
        }
        catch {
            return reply.redirect(`${redirectBase}/auth/callback?error=google_failed`);
        }
    });
    app.post("/auth/refresh", async (request, reply) => {
        const body = refreshSchema.safeParse(request.body ?? {});
        const cookieToken = request.cookies?.[REFRESH_COOKIE];
        const refreshToken = body.success ? body.data.refreshToken : cookieToken;
        if (!refreshToken)
            return reply.status(401).send({ error: { code: "UNAUTHORIZED", message: "Missing refresh token." } });
        const result = await refreshCustomerSession(supabase, env, refreshToken);
        // issue new access token only; keep refresh rotation already done in service (it rotated). Service returned new refresh.
        const session = { accessToken: result.accessToken, refreshToken: result.refreshToken, user: null };
        setSessionCookies(reply, env, { accessToken: result.accessToken, refreshToken: result.refreshToken });
        return reply.send({ session });
    });
    app.post("/auth/logout", { preHandler: app.requireCustomer }, async (request, reply) => {
        const cookieToken = request.cookies?.[REFRESH_COOKIE];
        const header = request.headers.authorization ?? "";
        const bearer = header.replace(/^Bearer\s+/i, "");
        await logoutCustomer(supabase, cookieToken || bearer);
        clearSessionCookies(reply, env);
        return reply.send({ ok: true });
    });
    app.get("/auth/me", { preHandler: app.requireCustomer }, async (request, reply) => {
        const profile = await getProfile(supabase, request.customer.id);
        return reply.send({ user: profile });
    });
    // Addresses
    app.get("/addresses", { preHandler: app.requireCustomer }, async (request, reply) => {
        return reply.send(await listAddresses(supabase, request.customer.id));
    });
    app.post("/addresses", { preHandler: app.requireCustomer }, async (request, reply) => {
        const body = addressSchema.parse(request.body);
        return reply.status(201).send(await createAddress(supabase, request.customer.id, body));
    });
    app.patch("/addresses/:id", { preHandler: app.requireCustomer }, async (request, reply) => {
        const { id } = idParamSchema.parse(request.params);
        const body = addressUpdateSchema.parse(request.body);
        const address = await updateAddress(supabase, request.customer.id, id, body);
        if (!address)
            return reply.status(404).send({ error: { code: "NOT_FOUND", message: "Address not found." } });
        return reply.send(address);
    });
    app.delete("/addresses/:id", { preHandler: app.requireCustomer }, async (request, reply) => {
        const { id } = idParamSchema.parse(request.params);
        const deleted = await deleteAddress(supabase, request.customer.id, id);
        if (!deleted)
            return reply.status(404).send({ error: { code: "NOT_FOUND", message: "Address not found." } });
        return reply.status(204).send();
    });
    // Favorites
    app.get("/favorites", { preHandler: app.requireCustomer }, async (request, reply) => {
        return reply.send(await listFavorites(supabase, request.customer.id));
    });
    app.post("/favorites", { preHandler: app.requireCustomer }, async (request, reply) => {
        const body = favoriteSchema.parse(request.body);
        await addFavorite(supabase, request.customer.id, body.productId);
        return reply.status(204).send();
    });
    app.delete("/favorites/:productId", { preHandler: app.requireCustomer }, async (request, reply) => {
        const { productId } = favoriteParamSchema.parse(request.params);
        await removeFavorite(supabase, request.customer.id, productId);
        return reply.status(204).send();
    });
};
