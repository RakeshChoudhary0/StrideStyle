import { timingSafeEqual, createHash, randomUUID } from "node:crypto";
import argon2 from "argon2";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Env } from "../config/env.js";
import {
  getProfile,
  getProfileByEmail,
  getProfileByGoogleSub,
  getProfileRowByEmail,
  setProfileVerified,
  upsertProfile,
  setProfilePassword,
} from "../db/supabase/index.js";
import {
  findCustomerSession,
  revokeCustomerSession,
} from "../db/supabase/sessions.js";
import { AppError } from "../lib/errors.js";
import { parseDurationToSeconds, signJwt, verifyJwt, randomToken, hashToken } from "../lib/tokens.js";
import { issueSession, persistRefreshToken } from "./customerSession.js";
import type {
  CustomerLoginInput,
  CustomerSignupInput,
  GoogleExchangeInput,
} from "../validators/auth.js";
import { toCustomerSession, toCustomerUser, type CustomerSessionDTO } from "./otp.service.js";

export type AdminRole = "super_admin" | "manager" | "staff";

export interface AdminPrincipal {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
}

export function verifyAdminCredentials(env: Env, email: string, password: string): AdminPrincipal {
  const emailMatches = safeEqual(email.trim().toLowerCase(), env.ADMIN_EMAIL.toLowerCase());
  const passwordMatches = safeEqual(password, env.ADMIN_PASSWORD);
  if (!emailMatches || !passwordMatches) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
  }
  return {
    id: "admin",
    name: "Store Admin",
    email: env.ADMIN_EMAIL,
    role: "super_admin",
  };
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) {
    timingSafeEqual(left, left);
    return false;
  }
  return timingSafeEqual(left, right);
}

export interface SignupResult {
  user: ReturnType<typeof toCustomerUser>;
  session: CustomerSessionDTO | null;
  requiresVerification: boolean;
}

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, { type: argon2.argon2id });
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}


export async function signupCustomer(
  db: SupabaseClient,
  input: CustomerSignupInput,
): Promise<SignupResult> {
  const existing = await getProfileByEmail(db, input.email);
  if (existing) {
    throw new AppError(409, "EMAIL_EXISTS", "An account with this email already exists. Sign in instead.");
  }
  const passwordHash = await hashPassword(input.password);
  const id = randomUUID();
  const profile = await upsertProfile(db, {
    id,
    name: input.name,
    email: input.email,
    phone: input.phone,
    isVerified: false,
    passwordHash,
    authProvider: "password",
  });
  return {
    user: toCustomerUser(profile),
    session: null,
    requiresVerification: true,
  };
}

export async function loginCustomer(
  db: SupabaseClient,
  env: Env,
  input: CustomerLoginInput,
): Promise<CustomerSessionDTO> {
  const row = await getProfileRowByEmail(db, input.email);
  if (!row) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
  }
  if (!row.password_hash) {
    throw new AppError(401, "INVALID_CREDENTIALS", "This account uses Google sign-in. Continue with Google.");
  }
  const ok = await verifyPassword(row.password_hash, input.password);
  if (!ok) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
  }
  if (!row.is_verified) {
    throw new AppError(403, "EMAIL_NOT_VERIFIED", "Verify your email with the OTP code before signing in.");
  }
  const session = issueSession(env, {
    id: row.id,
    email: row.email,
    name: row.name,
    phone: row.phone,
    is_verified: row.is_verified,
  });
  await persistRefreshToken(db, env, row.id, session.refreshToken);
  return session;
}

export async function refreshCustomerSession(
  db: SupabaseClient,
  env: Env,
  refreshToken: string,
): Promise<{ accessToken: string; refreshToken: string }> {
  const row = await findCustomerSession(db, hashToken(refreshToken));
  if (!row || row.revoked_at) {
    throw new AppError(401, "INVALID_REFRESH_TOKEN", "Session expired. Please sign in again.");
  }
  if (new Date(row.expires_at).getTime() < Date.now()) {
    throw new AppError(401, "INVALID_REFRESH_TOKEN", "Session expired. Please sign in again.");
  }
  // Rotate: revoke old, issue new.
  await revokeCustomerSession(db, hashToken(refreshToken));
  const profile = await getProfile(db, row.user_id);
  if (!profile) throw new AppError(401, "INVALID_REFRESH_TOKEN", "Session expired. Please sign in again.");
  const accessExpires = parseDurationToSeconds(env.CUSTOMER_JWT_EXPIRES_IN);
  const accessToken = signJwt(
    { sub: profile.id, email: profile.email, role: "customer" },
    env.CUSTOMER_JWT_SECRET,
    accessExpires,
  );
  const newRefresh = randomToken(48);
  await persistRefreshToken(db, env, profile.id, newRefresh);
  return { accessToken: accessToken, refreshToken: newRefresh };
}

export async function verifyCustomerToken(
  env: Env,
  token: string,
): Promise<{ id: string; email: string }> {
  const payload = verifyJwt(token, env.CUSTOMER_JWT_SECRET);
  if (!payload) throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
  return { id: payload.sub, email: payload.email };
}

export async function logoutCustomer(db: SupabaseClient, refreshToken?: string): Promise<void> {
  if (refreshToken) {
    await revokeCustomerSession(db, hashToken(refreshToken)).catch(() => undefined);
  }
}

// ---- Google OAuth 2.0 / OIDC ----

function base64UrlDecodeToString(input: string): string {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((input.length + 3) % 4);
  return Buffer.from(padded, "base64").toString("utf8");
}

async function fetchGoogleJwks(): Promise<Record<string, unknown>> {
  const res = await fetch("https://www.googleapis.com/oauth2/v3/certs");
  if (!res.ok) throw new AppError(503, "GOOGLE_NOT_CONFIGURED", "Google Sign-In is not available right now.");
  return (await res.json()) as Record<string, unknown>;
}

function buildPkce(): { verifier: string; challenge: string } {
  const verifier = randomToken(48);
  const challenge = createHash("sha256")
    .update(verifier)
    .digest("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return { verifier, challenge };
}

export function getGoogleAuthUrl(
  env: Env,
  redirectUri: string,
  state: string,
  codeChallenge: string,
): { url: string } {
  if (!env.GOOGLE_CLIENT_ID) {
    throw new AppError(503, "GOOGLE_NOT_CONFIGURED", "Google Sign-In is not available right now.");
  }
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return { url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}` };
}

export interface GoogleCallbackResult {
  session: CustomerSessionDTO;
  user: ReturnType<typeof toCustomerUser>;
}

export async function exchangeGoogleCode(
  env: Env,
  db: SupabaseClient,
  code: string,
  redirectUri: string,
  codeVerifier: string,
): Promise<CustomerSessionDTO> {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    throw new AppError(503, "GOOGLE_NOT_CONFIGURED", "Google Sign-In is not available right now.");
  }
  // Exchange code for tokens.
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
      code_verifier: codeVerifier,
    }).toString(),
  });
  if (!tokenRes.ok) {
    throw new AppError(401, "INVALID_GOOGLE_SESSION", "Google sign-in failed. Please try again.");
  }
  const tokenJson = (await tokenRes.json()) as { id_token?: string; access_token?: string };
  const idToken = tokenJson.id_token;
  if (!idToken) throw new AppError(401, "INVALID_GOOGLE_SESSION", "Google sign-in failed. Please try again.");

  // Verify ID token signature via JWKS.
  const [headerB64, payloadB64, sigB64] = idToken.split(".");
  const header = JSON.parse(base64UrlDecodeToString(headerB64)) as { kid?: string; alg?: string };
  const payload = JSON.parse(base64UrlDecodeToString(payloadB64)) as {
    sub: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    given_name?: string;
    iss?: string;
    aud?: string;
    exp?: number;
  };
  if (header.alg !== "RS256" || !header.kid) {
    throw new AppError(401, "INVALID_GOOGLE_SESSION", "Google sign-in failed. Please try again.");
  }
  if (payload.iss !== "https://accounts.google.com" && payload.iss !== "accounts.google.com") {
    throw new AppError(401, "INVALID_GOOGLE_SESSION", "Google sign-in failed. Please try again.");
  }
  if (payload.aud !== env.GOOGLE_CLIENT_ID) {
    throw new AppError(401, "INVALID_GOOGLE_SESSION", "Google sign-in failed. Please try again.");
  }
  if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
    throw new AppError(401, "INVALID_GOOGLE_SESSION", "Google sign-in failed. Please try again.");
  }
  if (!payload.email || !payload.email_verified) {
    throw new AppError(401, "INVALID_GOOGLE_SESSION", "Google account email is not verified.");
  }

  // Verify RSA signature.
  const jwks = (await fetchGoogleJwks()) as { keys?: Array<Record<string, unknown>> };
  const key = (jwks.keys ?? []).find((k) => k.kid === header.kid);
  if (!key) throw new AppError(401, "INVALID_GOOGLE_SESSION", "Google sign-in failed. Please try again.");
  const subtle = (globalThis as any).crypto.subtle;
  const cryptoKey = await subtle.importKey(
    "jwk",
    key,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const data = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
  const sig = Buffer.from(sigB64.replace(/-/g, "+").replace(/_/g, "/") + "===", "base64");
  const valid = await subtle.verify(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    sig,
    data,
  );
  if (!valid) throw new AppError(401, "INVALID_GOOGLE_SESSION", "Google sign-in failed. Please try again.");

  // Safe account linking.
  const email = payload.email;
  const existingBySub = await getProfileByGoogleSub(db, payload.sub);
  let profile = existingBySub;
  if (!profile) {
    const existingByEmail = await getProfileRowByEmail(db, email);
    if (existingByEmail) {
      if (existingByEmail.password_hash) {
        throw new AppError(
          409,
          "ACCOUNT_EXISTS",
          "An account with this email already exists. Sign in with your password first, then link Google from your account.",
        );
      }
      // Link google_sub to the existing (passwordless) profile.
      await upsertProfile(db, {
        id: existingByEmail.id,
        name: existingByEmail.name || payload.name || payload.given_name || email.split("@")[0],
        email,
        phone: existingByEmail.phone || "",
        isVerified: true,
        googleSub: payload.sub,
        authProvider: "google",
      });
      profile = await getProfile(db, existingByEmail.id);
    } else {
      const id = randomUUID();
      profile = await upsertProfile(db, {
        id,
        name: payload.name || payload.given_name || email.split("@")[0],
        email,
        phone: "",
        isVerified: true,
        passwordHash: null,
        authProvider: "google",
        googleSub: payload.sub,
      });
    }
  }
  if (!profile) throw new AppError(500, "GOOGLE_SIGNIN_FAILED", "Could not create your account.");

  const session = issueSession(env, {
    id: profile.id,
    email: profile.email,
    name: profile.name,
    phone: profile.phone,
    is_verified: true,
  });
  await persistRefreshToken(db, env, profile.id, session.refreshToken);
  return session;
}

export { buildPkce };
