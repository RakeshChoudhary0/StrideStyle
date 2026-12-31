import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  checkoutSchema,
  couponCreateSchema,
  saveProductSchema,
  storeProductQuerySchema,
  variantSku,
  variantSlug,
} from "../src/validators/index.js";

const variant = {
  color: "#111111",
  colorName: "Pitch Black",
  basePrice: 1499,
  discount: 10,
  images: ["https://cdn.example.com/a.jpg"],
  stock: [{ size: "M", stock: 10 }],
};

describe("product validation", () => {
  it("accepts a valid product payload", () => {
    const parsed = saveProductSchema.parse({
      name: "Boxy Heavyweight Tee",
      categorySlug: "tshirts",
      brand: "MunkAndMurphy",
      variants: [variant],
    });
    expect(parsed.variants[0]?.colorName).toBe("Pitch Black");
    expect(parsed.status).toBe("published");
  });

  it("rejects invalid colors, duplicate sizes and empty variants", () => {
    expect(() =>
      saveProductSchema.parse({
        name: "Bad Tee",
        categorySlug: "tshirts",
        variants: [{ ...variant, color: "black", stock: [{ size: "M", stock: 1 }, { size: "M", stock: 2 }] }],
      }),
    ).toThrow(ZodError);

    expect(() =>
      saveProductSchema.parse({ name: "No Variants", categorySlug: "tshirts", variants: [] }),
    ).toThrow(ZodError);
  });

  it("derives stable variant slugs and SKUs", () => {
    expect(variantSlug("Heavyweight Oversized Hoodie", "Pitch Black")).toBe(
      "heavyweight-oversized-hoodie-pitch-black",
    );
    expect(variantSku("Boxy Tee", "Off White")).toMatch(/^[A-Z0-9]+-[A-Z0-9]+$/);
  });

  it("parses storefront filters with defaults", () => {
    const query = storeProductQuerySchema.parse({ brand: "CheatXCode", minPrice: "500" });
    expect(query.sort).toBe("featured");
    expect(query.limit).toBe(60);
    expect(query.minPrice).toBe(500);
  });
});

describe("checkout validation", () => {
  it("validates Indian pincode and phone", () => {
    const parsed = checkoutSchema.parse({
      items: [{ variantId: "v1", size: "M", quantity: 1 }],
      address: {
        fullName: "Rakesh Kumar",
        addressLine1: "12 MG Road",
        city: "Mumbai",
        state: "Maharashtra",
        pincode: "400001",
        phone: "9876543210",
      },
    });
    expect(parsed.paymentMethod).toBe("cod");
    expect(parsed.address.country).toBe("India");

    expect(() =>
      checkoutSchema.parse({
        items: [{ variantId: "v1", size: "M", quantity: 1 }],
        address: {
          fullName: "Rakesh Kumar",
          addressLine1: "12 MG Road",
          city: "Mumbai",
          state: "Maharashtra",
          pincode: "4000",
          phone: "9876543210",
        },
      }),
    ).toThrow(ZodError);
  });
});

describe("coupon validation", () => {
  it("uppercases codes and rejects invalid date ranges", () => {
    const parsed = couponCreateSchema.parse({
      code: "welcome10",
      type: "percent",
      value: 10,
      validFrom: "2026-01-01",
      validUntil: "2026-12-31",
    });
    expect(parsed.code).toBe("WELCOME10");

    expect(() =>
      couponCreateSchema.parse({
        code: "BAD",
        type: "percent",
        value: 95,
        validFrom: "2026-12-31",
        validUntil: "2026-01-01",
      }),
    ).toThrow(ZodError);
  });
});
