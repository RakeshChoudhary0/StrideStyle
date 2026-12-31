import { z } from "zod";

export const adminLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  rememberMe: z.boolean().optional().default(false),
});

export const customerSignupSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email(),
  phone: z.string().trim().regex(/^[0-9+\-\s]{10,15}$/, "Enter a valid phone number"),
  password: z.string().min(6).max(100),
});

export const customerLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export const refreshSchema = z.object({ refreshToken: z.string().min(10) });

export const otpPurposeSchema = z.enum(["signup", "login", "reset"]);

export const otpRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  purpose: otpPurposeSchema.default("signup"),
});

export const otpVerifySchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code"),
  purpose: otpPurposeSchema.default("signup"),
});

export const googleUrlSchema = z.object({
  next: z
    .string()
    .trim()
    .max(300)
    .refine((value) => value.startsWith("/") && !value.startsWith("//"), "next must be a relative path")
    .optional(),
});

export const googleExchangeSchema = z.object({
  accessToken: z.string().min(10),
  refreshToken: z.string().min(10),
});

export type AdminLoginInput = z.infer<typeof adminLoginSchema>;
export type CustomerSignupInput = z.infer<typeof customerSignupSchema>;
export type CustomerLoginInput = z.infer<typeof customerLoginSchema>;
export type OtpPurpose = z.infer<typeof otpPurposeSchema>;
export type OtpRequestInput = z.infer<typeof otpRequestSchema>;
export type OtpVerifyInput = z.infer<typeof otpVerifySchema>;
export type GoogleExchangeInput = z.infer<typeof googleExchangeSchema>;
