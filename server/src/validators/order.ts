import { z } from "zod";

export const ORDER_STATUSES = [
  "placed",
  "packed",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
] as const;
export const PAYMENT_STATUSES = ["pending", "paid", "failed", "refunded"] as const;
export const PAYMENT_METHODS = ["cod", "upi", "card", "netbanking", "razorpay", "stripe"] as const;

export const orderStatusSchema = z.enum(ORDER_STATUSES);
export const paymentStatusSchema = z.enum(PAYMENT_STATUSES);
export const paymentMethodSchema = z.enum(PAYMENT_METHODS);

export const orderListQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  orderStatus: z.enum([...ORDER_STATUSES, "all"]).default("all"),
  paymentStatus: z.enum([...PAYMENT_STATUSES, "all"]).default("all"),
  paymentMethod: z.enum([...PAYMENT_METHODS, "all"]).default("all"),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
});

export const orderStatusUpdateSchema = z.object({
  status: orderStatusSchema,
  note: z.string().max(500).optional(),
  trackingNumber: z.string().max(120).optional(),
});

export const orderNoteSchema = z.object({ note: z.string().trim().min(1).max(500) });
export const orderReasonSchema = z.object({ reason: z.string().trim().max(500).optional() });
export const bulkOrderStatusSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(200),
  status: orderStatusSchema,
});

export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
