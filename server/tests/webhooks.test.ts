import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  verifyRazorpayPaymentSignature,
  verifyRazorpaySignature,
  verifyStripeSignature,
} from "../src/config/storage.js";

const hmac = (payload: string, secret: string) =>
  createHmac("sha256", secret).update(payload).digest("hex");

describe("webhook signature verification", () => {
  it("verifies Razorpay webhook signatures", () => {
    const secret = "whsec_test";
    const body = JSON.stringify({ event: "payment.captured" });
    const signature = hmac(body, secret);
    expect(verifyRazorpaySignature(body, signature, secret)).toBe(true);
    expect(verifyRazorpaySignature(body, "deadbeef", secret)).toBe(false);
  });

  it("verifies Razorpay checkout signatures", () => {
    const secret = "key_secret";
    const signature = hmac("order_123|pay_456", secret);
    expect(verifyRazorpayPaymentSignature("order_123", "pay_456", signature, secret)).toBe(true);
    expect(verifyRazorpayPaymentSignature("order_123", "pay_456", "bad", secret)).toBe(false);
  });

  it("verifies Stripe signatures with timestamp tolerance", () => {
    const secret = "whsec_stripe";
    const timestamp = Math.floor(Date.now() / 1000);
    const body = JSON.stringify({ type: "payment_intent.succeeded" });
    const signature = hmac(`${timestamp}.${body}`, secret);
    const header = `t=${timestamp},v1=${signature}`;
    expect(verifyStripeSignature(body, header, secret)).toBe(true);
    expect(verifyStripeSignature(body, header, "wrong-secret")).toBe(false);

    const stale = Math.floor(Date.now() / 1000) - 1000;
    const staleHeader = `t=${stale},v1=${hmac(`${stale}.${body}`, secret)}`;
    expect(verifyStripeSignature(body, staleHeader, secret)).toBe(false);
  });
});
