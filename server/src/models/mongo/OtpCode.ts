import mongoose, { type HydratedDocument, type InferSchemaType } from "mongoose";

const { Schema, model, models } = mongoose;

/**
 * Email OTP challenges. Codes are stored as HMAC hashes; the record is unique
 * per email + purpose and is removed automatically after it expires.
 */
const otpCodeSchema = new Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    purpose: { type: String, enum: ["signup", "login"], required: true },
    codeHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    attempts: { type: Number, default: 0, min: 0 },
    sendCount: { type: Number, default: 1, min: 0 },
    windowStartedAt: { type: Date, default: Date.now },
    lastSentAt: { type: Date, required: true },
    consumedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

otpCodeSchema.index({ email: 1, purpose: 1 }, { unique: true });
otpCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type OtpCodeDoc = HydratedDocument<InferSchemaType<typeof otpCodeSchema>>;
export const OtpCode = models.OtpCode ?? model("OtpCode", otpCodeSchema);
