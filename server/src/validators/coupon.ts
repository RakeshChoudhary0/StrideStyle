import { z } from "zod";

export const couponCreateSchema = z
  .object({
    code: z.string().trim().min(3).max(30).transform((value) => value.toUpperCase()),
    description: z.string().max(300).default(""),
    type: z.enum(["percent", "flat"]),
    value: z.coerce.number().min(1),
    minOrderAmount: z.coerce.number().min(0).default(0),
    maxDiscountAmount: z.coerce.number().min(0).nullable().default(null),
    usageLimit: z.coerce.number().int().min(0).default(0),
    validFrom: z.coerce.date().default(() => new Date()),
    validUntil: z.coerce.date(),
    isActive: z.boolean().default(true),
  })
  .superRefine((coupon, ctx) => {
    if (coupon.type === "percent" && coupon.value > 90) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "Percent discount cannot exceed 90" });
    }
    if (coupon.validUntil <= coupon.validFrom) {
      ctx.addIssue({
        code: "custom",
        path: ["validUntil"],
        message: "validUntil must be after validFrom",
      });
    }
  });

export const couponUpdateSchema = z.object({
  code: z.string().trim().min(3).max(30).transform((value) => value.toUpperCase()).optional(),
  description: z.string().max(300).optional(),
  type: z.enum(["percent", "flat"]).optional(),
  value: z.coerce.number().min(1).optional(),
  minOrderAmount: z.coerce.number().min(0).optional(),
  maxDiscountAmount: z.coerce.number().min(0).nullable().optional(),
  usageLimit: z.coerce.number().int().min(0).optional(),
  validFrom: z.coerce.date().optional(),
  validUntil: z.coerce.date().optional(),
  isActive: z.boolean().optional(),
});

export type CouponCreateInput = z.infer<typeof couponCreateSchema>;
export type CouponUpdateInput = z.infer<typeof couponUpdateSchema>;
