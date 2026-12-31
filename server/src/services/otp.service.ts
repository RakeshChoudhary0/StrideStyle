import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Env } from "../config/env.js";
import { AppError } from "../lib/errors.js";
import {
  getProfile,
  getProfileByEmail,
  getProfileRowByEmail,
  setProfileVerified,
} from "../db/supabase/index.js";
import {
  getOtpCode,
  upsertOtpCode,
  incrementOtpAttempts,
  consumeOtpCode,
  deleteOtpCode,
} from "../db/supabase/otp.js";
import { persistRefreshToken, issueSession as issueServerSession } from "./customerSession.js";
import type { OtpPurpose, OtpRequestInput, OtpVerifyInput } from "../validators/auth.js";

export const OTP_TTL_SECONDS = 10 * 60;
export const OTP_RESEND_SECONDS = 60;
const OTP_MAX_ATTEMPTS = 5;
const OTP_MAX_SENDS_PER_WINDOW = 5;
const OTP_WINDOW_MS = 60 * 60 * 1000;

export interface CustomerUserDTO {
  id: string;
  name: string;
  email: string;
  phone: string;
  isVerified: boolean;
}

import type { CustomerSessionDTO } from "./customerSession.js";
export type { CustomerSessionDTO };

export interface OtpRequestResult {
  sent: boolean;
  expiresInSeconds: number;
  resendAfterSeconds: number;
  devCode?: string;
}

export function toCustomerUser(user: { id: string; name: string; email: string; phone: string; isVerified: boolean }): CustomerUserDTO {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    isVerified: user.isVerified,
  };
}

export function toCustomerSession(
  session: { accessToken: string; refreshToken: string },
  user: { id: string; name: string; email: string; phone: string; isVerified: boolean },
): CustomerSessionDTO {
  return {
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    user: toCustomerUser(user),
  };
}

function hashOtp(env: Env, email: string, purpose: OtpPurpose, code: string): string {
  return createHmac("sha256", `${env.ADMIN_JWT_SECRET}:otp`)
    .update(`${email}:${purpose}:${code}`)
    .digest("hex");
}

function safeHexEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");
  if (left.length !== right.length || left.length === 0) return false;
  return timingSafeEqual(left, right);
}

async function sendOtpEmail(env: Env, to: string, code: string): Promise<void> {
  if (!env.RESEND_API_KEY) {
    if (env.NODE_ENV === "production" && !env.OTP_DEV_MODE) {
      throw new AppError(503, "EMAIL_NOT_CONFIGURED", "Email verification is not configured. Please contact support.");
    }
    return;
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env.OTP_FROM_EMAIL,
      to: [to],
      subject: "Your Stride Style verification code",
      text: `Your Stride Style verification code is ${code}. It expires in 10 minutes. Do not share this code.`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e4e4e7">
          <h1 style="font-size:18px;letter-spacing:2px;margin:0 0 12px">STRIDE STYLE</h1>
          <p style="font-size:14px;color:#52525b;margin:0 0 16px">Use this code to verify your email address.</p>
          <p style="font-size:30px;font-weight:800;letter-spacing:8px;margin:0 0 16px">${code}</p>
          <p style="font-size:12px;color:#71717a;margin:0">The code expires in 10 minutes. If you did not request it, ignore this email.</p>
        </div>
      `,
    }),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new AppError(502, "EMAIL_SEND_FAILED", "Could not send the verification email. Please try again.", detail.slice(0, 300));
  }
}

export async function requestOtp(
  env: Env,
  db: SupabaseClient,
  input: OtpRequestInput,
): Promise<OtpRequestResult> {
  const email = input.email;
  const profile = await getProfileByEmail(db, email);
  if (!profile) {
    throw new AppError(404, "ACCOUNT_NOT_FOUND", "No account found for this email. Create an account first.");
  }

  const now = new Date();
  const existing = await getOtpCode(db, email, input.purpose);
  if (existing && !existing.consumed_at) {
    const sinceLast = now.getTime() - new Date(existing.last_sent_at).getTime();
    if (sinceLast < OTP_RESEND_SECONDS * 1000) {
      const retryAfter = Math.ceil((OTP_RESEND_SECONDS * 1000 - sinceLast) / 1000);
      throw new AppError(429, "OTP_COOLDOWN", `Please wait ${retryAfter} seconds before requesting a new code.`, {
        retryAfter,
      });
    }
    const windowStart = new Date(existing.window_started_at).getTime();
    const withinWindow = now.getTime() - windowStart < OTP_WINDOW_MS;
    if (withinWindow && existing.send_count >= OTP_MAX_SENDS_PER_WINDOW) {
      throw new AppError(429, "OTP_RATE_LIMITED", "Too many codes requested. Please try again later.");
    }
  }

  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  const codeHash = hashOtp(env, email, input.purpose, code);
  const expiresAt = new Date(now.getTime() + OTP_TTL_SECONDS * 1000).toISOString();

  const withinWindow = existing && !existing.consumed_at
    ? now.getTime() - new Date(existing.window_started_at).getTime() < OTP_WINDOW_MS
    : false;
  const baseFields = {
    email,
    purpose: input.purpose,
    codeHash,
    expiresAt,
    attempts: 0,
    lastSentAt: now.toISOString(),
    sendCount: withinWindow ? (existing?.send_count ?? 0) + 1 : 1,
    windowStartedAt: withinWindow ? existing!.window_started_at : now.toISOString(),
    consumedAt: null as null,
  };

  await upsertOtpCode(db, {
    email,
    purpose: input.purpose,
    codeHash,
    expiresAt,
    attempts: 0,
    lastSentAt: now.toISOString(),
    sendCount: baseFields.sendCount,
    windowStartedAt: baseFields.windowStartedAt,
    consumedAt: null,
  });

  try {
    await sendOtpEmail(env, email, code);
  } catch (error) {
    await deleteOtpCode(db, email, input.purpose, codeHash);
    throw error;
  }

  const devCode = env.RESEND_API_KEY ? undefined : code;
  return {
    sent: true,
    expiresInSeconds: OTP_TTL_SECONDS,
    resendAfterSeconds: OTP_RESEND_SECONDS,
    ...(devCode ? { devCode } : {}),
  };
}

export async function verifyOtpCode(
  env: Env,
  db: SupabaseClient,
  email: string,
  purpose: OtpPurpose,
  code: string,
): Promise<{ profileRow: NonNullable<Awaited<ReturnType<typeof getProfileRowByEmail>>> }> {
  const record = await getOtpCode(db, email, purpose);
  if (!record || record.consumed_at) {
    throw new AppError(400, "OTP_EXPIRED", "This code is no longer valid. Request a new code.");
  }
  if (new Date(record.expires_at).getTime() < Date.now()) {
    throw new AppError(400, "OTP_EXPIRED", "This code has expired. Request a new code.");
  }
  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    throw new AppError(429, "OTP_ATTEMPTS_EXCEEDED", "Too many wrong attempts. Request a new code.");
  }
  const expected = hashOtp(env, email, purpose, code);
  if (!safeHexEqual(expected, record.code_hash)) {
    await incrementOtpAttempts(db, record.id);
    throw new AppError(400, "INVALID_OTP", "Incorrect code. Check the code and try again.");
  }
  const profileRow = await getProfileRowByEmail(db, email);
  if (!profileRow) {
    throw new AppError(404, "ACCOUNT_NOT_FOUND", "No account found for this email.");
  }
  await consumeOtpCode(db, record.id);
  return { profileRow };
}

export async function verifyOtpAndSignIn(
  env: Env,
  db: SupabaseClient,
  input: OtpVerifyInput,
): Promise<CustomerSessionDTO> {
  const { profileRow } = await verifyOtpCode(env, db, input.email, input.purpose, input.code);
  const verifiedProfile = await setProfileVerified(db, profileRow.id, true);
  if (input.purpose === "reset") {
    return toCustomerSession({ accessToken: "", refreshToken: "" }, verifiedProfile);
  }
  const session = issueServerSession(env, {
    id: verifiedProfile.id,
    email: verifiedProfile.email,
    name: verifiedProfile.name,
    phone: verifiedProfile.phone,
    is_verified: true,
  });
  await persistRefreshToken(db, env, verifiedProfile.id, session.refreshToken);
  return toCustomerSession(session, verifiedProfile);
}
