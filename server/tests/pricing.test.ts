import { describe, expect, it } from "vitest";
import {
  calculateDeliveryFee,
  computeTotals,
  evaluateCoupon,
} from "../src/services/pricing.js";

const now = new Date("2026-12-29T10:00:00Z");

describe("evaluateCoupon", () => {
  it("applies percentage coupons and caps the discount", () => {
    const result = evaluateCoupon(
      {
        type: "percent",
        value: 20,
        minOrderAmount: 1000,
        maxDiscountAmount: 300,
        validFrom: "2026-12-01T00:00:00Z",
        validUntil: "2027-01-01T00:00:00Z",
        isActive: true,
      },
      2500,
      now,
    );
    expect(result.valid).toBe(true);
    expect(result.discount).toBe(300);
  });

  it("applies flat coupons", () => {
    const result = evaluateCoupon(
      { type: "flat", value: 150, validFrom: "2026-12-01", validUntil: "2027-01-01", isActive: true },
      999,
      now,
    );
    expect(result.valid).toBe(true);
    expect(result.discount).toBe(150);
  });

  it("rejects expired, inactive, below-minimum and exhausted coupons", () => {
    expect(
      evaluateCoupon(
        { type: "flat", value: 100, validUntil: "2026-01-01", isActive: true },
        1000,
        now,
      ).valid,
    ).toBe(false);

    expect(
      evaluateCoupon(
        { type: "flat", value: 100, validUntil: "2027-01-01", isActive: false },
        1000,
        now,
      ).valid,
    ).toBe(false);

    expect(
      evaluateCoupon(
        { type: "flat", value: 100, minOrderAmount: 2000, validUntil: "2027-01-01", isActive: true },
        1000,
        now,
      ).valid,
    ).toBe(false);

    expect(
      evaluateCoupon(
        { type: "flat", value: 100, usageLimit: 5, usageCount: 5, validUntil: "2027-01-01", isActive: true },
        1000,
        now,
      ).valid,
    ).toBe(false);
  });

  it("never discounts more than the subtotal", () => {
    const result = evaluateCoupon(
      { type: "flat", value: 500, validUntil: "2027-01-01", isActive: true },
      300,
      now,
    );
    expect(result.discount).toBe(300);
  });
});

describe("delivery and totals", () => {
  it("gives free delivery above the threshold", () => {
    expect(
      calculateDeliveryFee({
        subtotal: 1499,
        allItemsFreeDelivery: false,
        freeDeliveryThreshold: 1499,
        flatShippingFee: 99,
      }),
    ).toBe(0);
    expect(
      calculateDeliveryFee({
        subtotal: 999,
        allItemsFreeDelivery: false,
        freeDeliveryThreshold: 1499,
        flatShippingFee: 99,
      }),
    ).toBe(99);
    expect(
      calculateDeliveryFee({
        subtotal: 500,
        allItemsFreeDelivery: true,
        freeDeliveryThreshold: 1499,
        flatShippingFee: 99,
      }),
    ).toBe(0);
  });

  it("computes totals after discount plus delivery", () => {
    expect(
      computeTotals({ subtotal: 2000, discount: 200, deliveryFee: 0 }),
    ).toEqual({ subtotal: 2000, discountAmount: 200, deliveryFee: 0, totalAmount: 1800 });
    expect(
      computeTotals({ subtotal: 500, discount: 0, deliveryFee: 99 }),
    ).toEqual({ subtotal: 500, discountAmount: 0, deliveryFee: 99, totalAmount: 599 });
  });
});
