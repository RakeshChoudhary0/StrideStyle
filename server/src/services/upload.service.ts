import type { Env } from "../config/env.js";
import { createSignedUpload, type SignedUpload } from "../config/storage.js";
import { AppError } from "../lib/errors.js";
import type { UploadSignInput } from "../validators/settings.js";

export async function signImageUpload(env: Env, input: UploadSignInput): Promise<SignedUpload> {
  try {
    return await createSignedUpload(env, input);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Upload failed.";
    if (message.includes("not configured")) {
      throw new AppError(503, "UPLOAD_NOT_CONFIGURED", message);
    }
    throw new AppError(400, "UPLOAD_SIGN_FAILED", message);
  }
}
