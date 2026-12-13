import type {
  OrderItem,
  OrderStatus,
  OrderStatusHistory,
  Orders,
  PaymentMethod,
  PaymentStatus,
} from "@/types";
import { initialVariants, initialParents } from "./catalog";
import { initialAddresses, initialUsers } from "./customers";

// Deterministic pseudo-random helper for consistent realistic spread
function seeded(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

const now = new Date("2026-12-10T10:30:00Z").getTime();

const statusPool: OrderStatus[] = [
  "delivered", "delivered", "delivered", "delivered", "delivered", "delivered",
  "shipped", "shipped",
  "packed",
  "placed", "placed",
  "cancelled",
  "returned",
];

const paymentMethods: PaymentMethod[] = ["upi", "upi", "upi", "card", "card", "cod", "netbanking"];

export const initialOrders: Orders[] = [];
export const initialOrderItems: OrderItem[] = [];
export const initialOrderHistory: OrderStatusHistory[] = [];

const parentMap = new Map(initialParents.map((p) => [p._id, p]));

for (let i = 0; i < 120; i++) {
  const idx = i + 1;
  const orderId = `SS-${2400 + idx}`;

  // Spread across last 12 months, heavier in recent 30 days & today
  let daysAgo: number;
  if (i < 6) {
    daysAgo = seeded(i + 1) * 0.4; // today
  } else if (i < 22) {
    daysAgo = 1 + seeded(i + 11) * 6; // last 7 days
  } else if (i < 55) {
    daysAgo = 7 + seeded(i + 23) * 23; // last 30 days
  } else {
    daysAgo = 30 + seeded(i + 37) * 330; // up to 360 days
  }

  const createdAt = new Date(now - daysAgo * 86400000);
  const customerIndex = Math.floor(seeded(i * 3 + 7) * initialUsers.length);
  const user = initialUsers[customerIndex];
  const userAddress = initialAddresses.find((a) => a.userId === user.id) ?? initialAddresses[0];

  // Recent orders more likely to be placed/packed/shipped
  let orderStatus: OrderStatus;
  if (i < 5) {
    orderStatus = i % 2 === 0 ? "placed" : "packed";
  } else if (i < 12) {
    orderStatus = i % 3 === 0 ? "placed" : "shipped";
  } else {
    orderStatus = statusPool[Math.floor(seeded(i * 5 + 19) * statusPool.length)];
  }

  const paymentMethod = paymentMethods[Math.floor(seeded(i * 7 + 31) * paymentMethods.length)];

  let paymentStatus: PaymentStatus = "paid";
  if (orderStatus === "cancelled") {
    paymentStatus = paymentMethod === "cod" ? "failed" : "refunded";
  } else if (orderStatus === "returned") {
    paymentStatus = "refunded";
  } else if (paymentMethod === "cod" && orderStatus !== "delivered") {
    paymentStatus = "pending";
  }

  // 1-4 items per order
  const itemsCount = 1 + Math.floor(seeded(i * 11 + 43) * 3.4);
  let subtotal = 0;

  for (let j = 0; j < itemsCount; j++) {
    const varIdx = Math.floor(seeded(i * 17 + j * 13 + 5) * (initialVariants.length - 2));
    const variant = initialVariants[varIdx];
    const parent = parentMap.get(variant.parent);
    const size = variant.sizes[Math.floor(seeded(i * 19 + j * 7) * variant.sizes.length)] ?? "L";
    const quantity = seeded(i * 23 + j) > 0.82 ? 2 : 1;
    const price = variant.salePrice;
    subtotal += price * quantity;

    initialOrderItems.push({
      id: `oi-${idx}-${j + 1}`,
      orderId,
      productId: parent?._id ?? variant.parent,
      variantId: variant._id,
      productName: parent?.name ?? variant.name,
      colorName: variant.colorName,
      size,
      image: variant.images[0],
      quantity,
      price,
      createdAt,
    });
  }

  const deliveryFee = subtotal >= 1999 ? 0 : 99;
  const discountAmount = seeded(i * 29 + 3) > 0.72 ? Math.round(subtotal * 0.1) : 0;
  const totalAmount = Math.max(0, subtotal + deliveryFee - discountAmount);

  const updatedAt = new Date(createdAt.getTime() + 4 * 3600000);

  initialOrders.push({
    id: orderId,
    userId: user.id,
    totalAmount,
    subtotal,
    deliveryFee,
    discountAmount,
    orderStatus,
    paymentMethod,
    paymentStatus,
    shippingAddressId: userAddress.id,
    billingAddressId: userAddress.id,
    trackingNumber:
      orderStatus === "shipped" || orderStatus === "delivered"
        ? `BLUEDART${8842100 + idx}`
        : undefined,
    internalNotes:
      orderStatus === "placed"
        ? ["Awaiting warehouse pick & QC check."]
        : orderStatus === "returned"
          ? ["Customer requested size exchange; pickup completed."]
          : [],
    createdAt,
    updatedAt,
  });

  // Build realistic status history
  initialOrderHistory.push({
    id: `osh-${idx}-1`,
    orderId,
    status: "placed",
    note: `Order placed via ${paymentMethod.toUpperCase()}`,
    createdAt,
  });

  if (["packed", "shipped", "delivered", "returned"].includes(orderStatus)) {
    initialOrderHistory.push({
      id: `osh-${idx}-2`,
      orderId,
      status: "packed",
      note: "Quality checked and packed at Bhiwandi fulfillment hub.",
      createdAt: new Date(createdAt.getTime() + 5 * 3600000),
    });
  }
  if (["shipped", "delivered", "returned"].includes(orderStatus)) {
    initialOrderHistory.push({
      id: `osh-${idx}-3`,
      orderId,
      status: "shipped",
      note: `Handed over to BlueDart Air Express (AWB BLUEDART${8842100 + idx}).`,
      createdAt: new Date(createdAt.getTime() + 24 * 3600000),
    });
  }
  if (["delivered", "returned"].includes(orderStatus)) {
    initialOrderHistory.push({
      id: `osh-${idx}-4`,
      orderId,
      status: "delivered",
      note: `Delivered to ${userAddress.city} (${userAddress.pincode}).`,
      createdAt: new Date(createdAt.getTime() + 72 * 3600000),
    });
  }
  if (orderStatus === "cancelled") {
    initialOrderHistory.push({
      id: `osh-${idx}-5`,
      orderId,
      status: "cancelled",
      note: "Cancelled prior to dispatch per customer request.",
      createdAt: new Date(createdAt.getTime() + 6 * 3600000),
    });
  }
  if (orderStatus === "returned") {
    initialOrderHistory.push({
      id: `osh-${idx}-6`,
      orderId,
      status: "returned",
      note: "Return package inspected at hub and refund processed.",
      createdAt: new Date(createdAt.getTime() + 144 * 3600000),
    });
  }
}

// Sort newest first
initialOrders.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
