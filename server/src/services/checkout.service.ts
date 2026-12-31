import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Env } from "../config/env.js";
import { Variant } from "../models/mongo/Variant.js";
import { AppError, badRequest, notFound } from "../lib/errors.js";
import type { CheckoutInput, QuoteInput } from "../validators/checkout.js";
import {
  createOrder as createSupabaseOrder,
  createPayment,
  getOrder,
  getSettings,
  insertHistory,
  insertOrderItems,
  listOrderItems,
  updateOrder,
  updatePaymentForOrder,
} from "../db/supabase/index.js";
import { findCouponByCode, incrementCouponUsage, decrementCouponUsage } from "./coupon.service.js";
import { findVariantsForCheckout } from "./catalog.service.js";
import { calculateDeliveryFee, computeTotals, evaluateCoupon } from "./pricing.js";
import { verifyRazorpayPaymentSignature } from "../config/storage.js";

export interface PricedItem {
  variantId: string;
  productId: string;
  sku: string;
  productName: string;
  variantName: string;
  colorName: string;
  size: string;
  image: string;
  price: number;
  quantity: number;
  lineTotal: number;
  isFreeDelivery: boolean;
}

export interface QuoteResult {
  items: PricedItem[];
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  totalAmount: number;
  coupon: { code: string; applied: boolean; discount: number; message?: string } | null;
  paymentMethods: {
    cod: boolean;
    upi: boolean;
    card: boolean;
    netbanking: boolean;
  };
}

async function priceItems(supabase: SupabaseClient, items: QuoteInput["items"]) {
  const variantIds = Array.from(new Set(items.map((item) => item.variantId)));
  const catalog = await findVariantsForCheckout(variantIds);
  const priced: PricedItem[] = [];

  for (const item of items) {
    const entry = catalog.get(item.variantId);
    if (!entry) throw badRequest("An item in your bag is no longer available.");
    if (entry.variant.isActive === false) throw badRequest(`${entry.product.name} is no longer available.`);
    if (entry.product.status !== "published") throw badRequest(`${entry.product.name} is not available for sale.`);

    const available = entry.stockFor(item.size);
    if (available < item.quantity) {
      throw badRequest(
        available === 0
          ? `${entry.product.name} (${entry.variant.colorName}) in size ${item.size} is sold out.`
          : `Only ${available} left of ${entry.product.name} (${entry.variant.colorName}) in size ${item.size}.`,
      );
    }

    priced.push({
      variantId: String(entry.variant._id),
      productId: String(entry.product._id),
      sku: entry.variant.sku,
      productName: entry.product.name,
      variantName: entry.variant.colorName,
      colorName: entry.variant.colorName,
      size: item.size,
      image: (entry.variant.images ?? [])[0] ?? "",
      price: entry.salePrice,
      quantity: item.quantity,
      lineTotal: entry.salePrice * item.quantity,
      isFreeDelivery: Boolean(entry.variant.isFreeDelivery),
    });
  }

  const settings = await getSettings(supabase);
  const subtotal = priced.reduce((sum, item) => sum + item.lineTotal, 0);
  return { priced, settings, subtotal };
}

export async function quoteCart(input: QuoteInput, supabase: SupabaseClient): Promise<QuoteResult> {
  const { priced, settings, subtotal } = await priceItems(supabase, input.items);
  const deliveryFee = calculateDeliveryFee({
    subtotal,
    allItemsFreeDelivery: priced.every((item) => item.isFreeDelivery),
    freeDeliveryThreshold: settings.freeDeliveryThreshold,
    flatShippingFee: settings.flatShippingFee,
  });

  let discountAmount = 0;
  let couponInfo: QuoteResult["coupon"] = null;

  if (input.couponCode?.trim()) {
    const code = input.couponCode.trim().toUpperCase();
    const coupon = await findCouponByCode(code);
    const evaluated = evaluateCoupon(coupon, subtotal);
    if (evaluated.valid) {
      discountAmount = evaluated.discount;
      couponInfo = { code, applied: true, discount: evaluated.discount, message: "Coupon applied." };
    } else {
      couponInfo = { code, applied: false, discount: 0, message: evaluated.reason };
    }
  }

  const totals = computeTotals({ subtotal, discount: discountAmount, deliveryFee });
  return {
    items: priced,
    ...totals,
    coupon: couponInfo,
    paymentMethods: {
      cod: settings.enableCOD,
      upi: settings.enableUPI,
      card: settings.enableCard,
      netbanking: settings.enableNetBanking,
    },
  };
}

function generateOrderNumber(): string {
  return `SS-${Date.now().toString(36).toUpperCase()}-${randomBytes(2).toString("hex").toUpperCase()}`;
}

async function createRazorpayOrder(
  env: Env,
  amountInr: number,
  receipt: string,
): Promise<string | null> {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) return null;
  try {
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString("base64")}`,
      },
      body: JSON.stringify({
        amount: Math.round(amountInr * 100),
        currency: "INR",
        receipt,
        payment_capture: 1,
      }),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as { id?: string };
    return payload.id ?? null;
  } catch {
    return null;
  }
}

export interface CheckoutResult {
  order: Awaited<ReturnType<typeof getOrder>>;
  items: Awaited<ReturnType<typeof listOrderItems>>;
  payment: Awaited<ReturnType<typeof createPayment>>;
  paymentIntent?: {
    provider: "razorpay" | "stripe";
    keyId?: string;
    providerOrderId?: string | null;
    amount: number;
    currency: string;
  };
}

/**
 * Atomic checkout:
 *  1. Re-price and validate every line against live Mongo stock.
 *  2. Decrement each variant size with a conditional $inc (fails if not enough).
 *  3. Create the order, snapshot items, history, and payment row in Supabase.
 *  4. Roll back stock and coupon usage if any later step fails.
 */
export async function placeOrder(
  env: Env,
  supabase: SupabaseClient,
  input: CheckoutInput,
  userId: string | null,
): Promise<CheckoutResult> {
  const quote = await quoteCart(
    { items: input.items, couponCode: input.couponCode },
    supabase,
  );

  if (input.couponCode?.trim() && quote.coupon && !quote.coupon.applied) {
    // Coupon was supplied but is invalid: place the order without it only if we
    // reject explicitly. Rejecting avoids silently charging a different total.
    throw new AppError(400, "INVALID_COUPON", quote.coupon.message ?? "Coupon is not valid.");
  }

  if (!env.RAZORPAY_KEY_ID && input.paymentMethod === "razorpay") {
    // Allow deployment without live keys: payment stays pending, order is placed.
  }

  const decremented: Array<{ variantId: string; size: string; quantity: number }> = [];
  try {
    for (const item of quote.items) {
      const result = await Variant.updateOne(
        {
          _id: item.variantId,
          stock: { $elemMatch: { size: item.size, stock: { $gte: item.quantity } } },
        },
        { $inc: { "stock.$.stock": -item.quantity } },
      );
      if (result.modifiedCount === 0) {
        throw new AppError(409, "OUT_OF_STOCK", `${item.productName} (${item.colorName}, ${item.size}) just sold out.`);
      }
      decremented.push({ variantId: item.variantId, size: item.size, quantity: item.quantity });
    }

    const orderNumber = generateOrderNumber();
    const isOnline = input.paymentMethod !== "cod";
    const order = await createSupabaseOrder(supabase, {
      orderNumber,
      userId,
      subtotal: quote.subtotal,
      deliveryFee: quote.deliveryFee,
      discountAmount: quote.discountAmount,
      totalAmount: quote.totalAmount,
      couponCode: quote.coupon?.applied ? quote.coupon.code : null,
      paymentMethod: input.paymentMethod,
      paymentStatus: "pending",
      shippingAddress: { ...input.address },
      billingAddress: { ...input.address },
    });
    if (!order) throw new AppError(500, "ORDER_FAILED", "Could not create order.");

    try {
      await insertOrderItems(
        supabase,
        order.id,
        quote.items.map((item) => ({
          productId: item.productId,
          variantId: item.variantId,
          sku: item.sku,
          productName: item.productName,
          variantName: item.variantName,
          size: item.size,
          image: item.image,
          quantity: item.quantity,
          price: item.price,
        })),
      );

      await insertHistory(supabase, order.id, "placed", "Order placed by customer.");
      if (input.couponCode?.trim() && quote.coupon?.applied) {
        await incrementCouponUsage(quote.coupon.code);
      }

      let payment = await createPayment(supabase, {
        orderId: order.id,
        provider: input.paymentMethod,
        amount: quote.totalAmount,
        status: "pending",
      });

      let paymentIntent: CheckoutResult["paymentIntent"];
      if (input.paymentMethod === "razorpay" && isOnline) {
        const providerOrderId = await createRazorpayOrder(env, quote.totalAmount, orderNumber);
        if (providerOrderId) {
          payment = (await updatePaymentForOrder(supabase, order.id, { provider_order_id: providerOrderId })) ?? payment;
        }
        paymentIntent = {
          provider: "razorpay",
          keyId: env.RAZORPAY_KEY_ID,
          providerOrderId,
          amount: quote.totalAmount,
          currency: "INR",
        };
      } else if (input.paymentMethod === "stripe") {
        paymentIntent = {
          provider: "stripe",
          amount: quote.totalAmount,
          currency: "INR",
        };
      }

      const items = await listOrderItems(supabase, order.id);
      return { order, items, payment, paymentIntent };
    } catch (error) {
      await updateOrder(supabase, order.id, {
        order_status: "cancelled",
        payment_status: "failed",
      });
      throw error;
    }
  } catch (error) {
    for (const entry of decremented) {
      await Variant.updateOne(
        { _id: entry.variantId, "stock.size": entry.size },
        { $inc: { "stock.$.stock": entry.quantity } },
      );
    }
    if (quote.coupon?.applied) await decrementCouponUsage(quote.coupon.code);
    if (error instanceof AppError) throw error;
    throw new AppError(
      500,
      "CHECKOUT_FAILED",
      error instanceof Error ? error.message : "Checkout failed. Please try again.",
    );
  }
}

export async function verifyRazorpayPayment(
  env: Env,
  supabase: SupabaseClient,
  input: {
    orderId: string;
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  },
  userId: string | null,
): Promise<{ order: NonNullable<Awaited<ReturnType<typeof getOrder>>> }> {
  const order = await getOrder(supabase, input.orderId);
  if (!order) throw notFound("Order");
  if (userId && order.userId && order.userId !== userId) throw notFound("Order");
  if (!env.RAZORPAY_KEY_SECRET) {
    throw new AppError(503, "PAYMENT_NOT_CONFIGURED", "Razorpay is not configured.");
  }
  const valid = verifyRazorpayPaymentSignature(
    input.razorpay_order_id,
    input.razorpay_payment_id,
    input.razorpay_signature,
    env.RAZORPAY_KEY_SECRET,
  );
  if (!valid) throw new AppError(400, "INVALID_SIGNATURE", "Payment signature verification failed.");

  await updatePaymentForOrder(supabase, order.id, {
    status: "paid",
    provider_payment_id: input.razorpay_payment_id,
  });
  await updateOrder(supabase, order.id, { payment_status: "paid" });
  await insertHistory(supabase, order.id, order.orderStatus, "Razorpay payment confirmed.");
  const updated = await getOrder(supabase, order.id);
  return { order: updated! };
}

/** Marks a payment as paid/failed from a verified provider webhook. */
export async function applyPaymentWebhook(
  supabase: SupabaseClient,
  orderId: string,
  status: "paid" | "failed" | "refunded",
  providerPaymentId?: string,
  note?: string,
): Promise<void> {
  const order = await getOrder(supabase, orderId);
  if (!order) throw notFound("Order");
  await updatePaymentForOrder(supabase, orderId, {
    status,
    ...(providerPaymentId && { provider_payment_id: providerPaymentId }),
  });
  await updateOrder(supabase, orderId, {
    payment_status: status,
    ...(status === "failed" ? { order_status: "cancelled" } : {}),
  });
  await insertHistory(supabase, orderId, order.orderStatus, note ?? `Payment ${status}.`);
}
