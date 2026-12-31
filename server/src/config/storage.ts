import { createHash, createHmac } from "node:crypto";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { Env } from "./env.js";

export interface SignedUpload {
  driver: "r2" | "cloudinary";
  uploadUrl: string;
  method: "PUT" | "POST";
  publicUrl: string;
  key: string;
  headers?: Record<string, string>;
  fields?: Record<string, string>;
  expiresIn: number;
}

const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

function safeSegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]/g, "-");
}

/**
 * Creates a short-lived signed upload target for Cloudflare R2 (S3 API) or
 * Cloudinary. The browser uploads the file directly to object storage; the
 * returned publicUrl is what gets saved on the variant/product.
 */
export async function createSignedUpload(
  env: Env,
  input: { filename: string; contentType: string; folder?: string },
  expiresIn = 300,
): Promise<SignedUpload> {
  const extension = EXT_BY_TYPE[input.contentType];
  if (!extension) {
    throw new Error(`Unsupported image type: ${input.contentType}`);
  }

  const folder = safeSegment(input.folder ?? "products");
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const baseName = safeSegment(input.filename.replace(/\.[^.]+$/, ""));
  const key = `${folder}/${baseName}-${unique}.${extension}`;

  if (env.UPLOAD_DRIVER === "cloudinary") {
    const cloud = env.CLOUDINARY_CLOUD_NAME;
    const apiKey = env.CLOUDINARY_API_KEY;
    const apiSecret = env.CLOUDINARY_API_SECRET;
    if (!cloud || !apiKey || !apiSecret) {
      throw new Error("Cloudinary upload is not configured.");
    }
    const timestamp = Math.floor(Date.now() / 1000);
    const publicId = key.replace(/\.[^.]+$/, "");
    const paramsToSign = `folder=${env.CLOUDINARY_FOLDER}&public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
    const signature = createHash("sha1").update(paramsToSign).digest("hex");

    return {
      driver: "cloudinary",
      uploadUrl: `https://api.cloudinary.com/v1_1/${cloud}/image/upload`,
      method: "POST",
      publicUrl: `https://res.cloudinary.com/${cloud}/image/upload/${publicId}`,
      key: publicId,
      expiresIn,
      fields: {
        api_key: apiKey,
        timestamp: String(timestamp),
        signature,
        folder: env.CLOUDINARY_FOLDER,
        public_id: publicId,
      },
    };
  }

  const accountId = env.R2_ACCOUNT_ID;
  const accessKeyId = env.R2_ACCESS_KEY_ID;
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY;
  const bucket = env.R2_BUCKET;
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    throw new Error("Cloudflare R2 upload is not configured.");
  }

  const client = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });

  const uploadUrl = await getSignedUrl(
    client,
    new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: input.contentType }),
    { expiresIn },
  );

  const publicBase = env.R2_PUBLIC_URL?.replace(/\/$/, "") ?? `https://${bucket}.${accountId}.r2.dev`;
  return {
    driver: "r2",
    uploadUrl,
    method: "PUT",
    publicUrl: `${publicBase}/${key}`,
    key,
    expiresIn,
    headers: { "Content-Type": input.contentType },
  };
}

/** Verifies a Razorpay webhook signature (hex HMAC-SHA256 of raw body). */
export function verifyRazorpaySignature(
  rawBody: string | Buffer,
  signature: string,
  secret: string,
): boolean {
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return timingSafeEqualHex(expected, signature);
}

/** Verifies Razorpay checkout signature: hmac_sha256(order_id|payment_id, key_secret). */
export function verifyRazorpayPaymentSignature(
  orderId: string,
  paymentId: string,
  signature: string,
  secret: string,
): boolean {
  const expected = createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  return timingSafeEqualHex(expected, signature);
}

/** Verifies a Stripe webhook signature header (t=...,v1=...). */
export function verifyStripeSignature(
  rawBody: string | Buffer,
  header: string,
  secret: string,
  toleranceSeconds = 300,
): boolean {
  const parts = header.split(",").reduce<Record<string, string>>((acc, part) => {
    const [key, value] = part.split("=");
    if (key && value) acc[key.trim()] = value.trim();
    return acc;
  }, {});
  const timestamp = Number(parts.t);
  const signature = parts.v1;
  if (!timestamp || !signature) return false;
  if (Math.abs(Date.now() / 1000 - timestamp) > toleranceSeconds) return false;
  const payload = `${timestamp}.${typeof rawBody === "string" ? rawBody : rawBody.toString("utf8")}`;
  const expected = createHmac("sha256", secret).update(payload).digest("hex");
  return timingSafeEqualHex(expected, signature);
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
