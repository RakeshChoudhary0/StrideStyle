import type { CouponDTO } from "./serializers.js";

export interface CouponCheckResult {
  valid: boolean;
  reason?: string;
  discount: number;
}

export interface CouponShape {
  code?: string;
  type: string;
  value: number;
  minOrderAmount?: number;
  maxDiscountAmount?: number | null;
  validFrom?: Date | string;
  validUntil?: Date | string;
  isActive?: boolean;
  usageLimit?: number;
  usageCount?: number;
}

/** Pure coupon evaluation so the same rules apply in cart quotes and checkout. */
export function evaluateCoupon(
  coupon: CouponShape | CouponDTO | Record<string, any> | null,
  subtotal: number,
  now: Date = new Date(),
): CouponCheckResult {
  if (!coupon) return { valid: false, reason: "Coupon not found.", discount: 0 };
  if (coupon.isActive === false) return { valid: false, reason: "Coupon is inactive.", discount: 0 };

  const validFrom = coupon.validFrom ? new Date(coupon.validFrom) : null;
  const validUntil = coupon.validUntil ? new Date(coupon.validUntil) : null;
  if (validFrom && now < validFrom) return { valid: false, reason: "Coupon is not active yet.", discount: 0 };
  if (validUntil && now > validUntil) return { valid: false, reason: "Coupon has expired.", discount: 0 };

  const minOrder = coupon.minOrderAmount ?? 0;
  if (subtotal < minOrder) {
    return {
      valid: false,
      reason: `Add ₹${Math.ceil(minOrder - subtotal).toLocaleString("en-IN")} more to use this coupon.`,
      discount: 0,
    };
  }

  const usageLimit = coupon.usageLimit ?? 0;
  const usageCount = coupon.usageCount ?? 0;
  if (usageLimit > 0 && usageCount >= usageLimit) {
    return { valid: false, reason: "Coupon usage limit reached.", discount: 0 };
  }

  let discount =
    coupon.type === "percent"
      ? Math.floor((subtotal * coupon.value) / 100)
      : Math.round(coupon.value);
  if (coupon.maxDiscountAmount && coupon.maxDiscountAmount > 0) {
    discount = Math.min(discount, coupon.maxDiscountAmount);
  }
  discount = Math.max(0, Math.min(discount, subtotal));
  return { valid: true, discount };
}

export function calculateDeliveryFee(input: {
  subtotal: number;
  allItemsFreeDelivery: boolean;
  freeDeliveryThreshold: number;
  flatShippingFee: number;
}): number {
  if (input.allItemsFreeDelivery) return 0;
  if (input.subtotal >= input.freeDeliveryThreshold) return 0;
  return input.flatShippingFee;
}

export function computeTotals(input: {
  subtotal: number;
  discount: number;
  deliveryFee: number;
}) {
  const total = Math.max(0, input.subtotal - input.discount) + input.deliveryFee;
  return {
    subtotal: input.subtotal,
    discountAmount: input.discount,
    deliveryFee: input.deliveryFee,
    totalAmount: Math.round(total * 100) / 100,
  };
}
