import { createSignedUpload } from "../config/storage.js";
import { AppError } from "../lib/errors.js";
export async function signImageUpload(env, input) {
    try {
        return await createSignedUpload(env, input);
    }
    catch (error) {
        const message = error instanceof Error ? error.message : "Upload failed.";
        if (message.includes("not configured")) {
            throw new AppError(503, "UPLOAD_NOT_CONFIGURED", message);
        }
        throw new AppError(400, "UPLOAD_SIGN_FAILED", message);
    }
}
