import { z } from "zod";
import { PAYMENT_METHODS } from "./order.js";

export const addressSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  addressLine1: z.string().trim().min(3).max(200),
  addressLine2: z.string().trim().max(200).optional().default(""),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  pincode: z.string().trim().regex(/^\d{6}$/, "Pincode must be 6 digits"),
  country: z.string().trim().min(2).max(60).default("India"),
  phone: z.string().trim().regex(/^[0-9+\-\s]{10,15}$/, "Enter a valid phone number"),
  type: z.enum(["home", "work", "other"]).default("home"),
  isDefault: z.boolean().default(false),
});

export const cartItemSchema = z.object({
  variantId: z.string().min(1),
  size: z.string().trim().min(1).max(10),
  quantity: z.coerce.number().int().min(1).max(20),
});

export const quoteSchema = z.object({
  items: z.array(cartItemSchema).min(1).max(50),
  couponCode: z.string().trim().max(30).optional(),
});

export const checkoutSchema = z.object({
  items: z.array(cartItemSchema).min(1).max(50),
  address: addressSchema,
  couponCode: z.string().trim().max(30).optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).default("cod"),
  notes: z.string().max(500).optional(),
});

export const addressUpdateSchema = addressSchema.partial();

export const razorpayVerifySchema = z.object({
  orderId: z.string().min(1),
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

export type AddressInput = z.infer<typeof addressSchema>;
export type CartItemInput = z.infer<typeof cartItemSchema>;
export type CheckoutInput = z.infer<typeof checkoutSchema>;
export type QuoteInput = z.infer<typeof quoteSchema>;
