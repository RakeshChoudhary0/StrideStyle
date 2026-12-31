import { z } from "zod";

export const settingsSchema = z.object({
  storeName: z.string().trim().min(1).max(120),
  storeTagline: z.string().max(300),
  logoUrl: z.string().max(2000),
  contactEmail: z.string().email(),
  contactPhone: z.string().max(30),
  gstNumber: z.string().max(30),
  address: z.string().max(300),
  city: z.string().max(80),
  state: z.string().max(80),
  pincode: z.string().max(10),
  freeDeliveryThreshold: z.coerce.number().min(0),
  flatShippingFee: z.coerce.number().min(0),
  estimatedDeliveryDays: z.string().max(40),
  enableCOD: z.boolean(),
  enableUPI: z.boolean(),
  enableCard: z.boolean(),
  enableNetBanking: z.boolean(),
  lowStockThreshold: z.coerce.number().int().min(0).max(1000),
  emailOnNewOrder: z.boolean(),
  emailOnLowStock: z.boolean(),
  dailySummaryEmail: z.boolean(),
});

export const settingsUpdateSchema = settingsSchema.partial();

export const uploadSignSchema = z.object({
  filename: z.string().trim().min(1).max(200),
  contentType: z.enum(["image/jpeg", "image/png", "image/webp", "image/avif"]),
  folder: z.string().trim().max(80).optional(),
});

export type SettingsInput = z.infer<typeof settingsSchema>;
export type UploadSignInput = z.infer<typeof uploadSignSchema>;
