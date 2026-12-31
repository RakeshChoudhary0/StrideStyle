import { DEFAULT_SETTINGS, getAddress, getOrder, getProfile, getSettings, insertHistory, listAllOrderItems, listHistory, listOrderItems, listOrders, listOrdersByUser, listProfiles, updateOrder, } from "../db/supabase/index.js";
import { notFound } from "../lib/errors.js";
function toAddress(value) {
    if (value && typeof value === "object") {
        const candidate = value;
        if ("addressLine1" in candidate)
            return candidate;
    }
    return value ?? {};
}
export async function listOrderSummaries(supabase, filters = {}) {
    const [orders, profiles, items] = await Promise.all([
        listOrders(supabase),
        listProfiles(supabase),
        listAllOrderItems(supabase),
    ]);
    const profileMap = new Map(profiles.map((profile) => [profile.id, profile]));
    const itemCount = new Map();
    for (const item of items)
        itemCount.set(item.orderId, (itemCount.get(item.orderId) ?? 0) + 1);
    const counts = {
        all: orders.length,
        placed: 0,
        packed: 0,
        shipped: 0,
        delivered: 0,
        cancelled: 0,
        returned: 0,
    };
    for (const order of orders)
        counts[order.orderStatus] = (counts[order.orderStatus] ?? 0) + 1;
    const from = filters.dateFrom ? new Date(filters.dateFrom) : null;
    const to = filters.dateTo ? new Date(`${filters.dateTo}T23:59:59.999Z`) : null;
    const term = filters.search?.trim().toLowerCase();
    const summaries = [];
    for (const order of orders) {
        const customer = order.userId ? profileMap.get(order.userId) : undefined;
        const customerName = customer?.name ?? "Guest Customer";
        if (filters.orderStatus && filters.orderStatus !== "all" && order.orderStatus !== filters.orderStatus)
            continue;
        if (filters.paymentStatus && filters.paymentStatus !== "all" && order.paymentStatus !== filters.paymentStatus)
            continue;
        if (filters.paymentMethod && filters.paymentMethod !== "all" && order.paymentMethod !== filters.paymentMethod)
            continue;
        if (from && new Date(order.createdAt) < from)
            continue;
        if (to && new Date(order.createdAt) > to)
            continue;
        if (term) {
            const haystack = `${order.id} ${order.orderNumber} ${customerName} ${customer?.phone ?? ""} ${customer?.email ?? ""}`.toLowerCase();
            if (!haystack.includes(term))
                continue;
        }
        summaries.push({
            ...order,
            customerName,
            customerPhone: customer?.phone ?? "",
            customerEmail: customer?.email ?? "",
            itemsCount: itemCount.get(order.id) ?? 0,
        });
    }
    return { orders: summaries, counts };
}
export async function getOrderDetail(supabase, id) {
    const order = await getOrder(supabase, id);
    if (!order)
        throw notFound("Order");
    const [customer, items, history, shippingById, billingById] = await Promise.all([
        order.userId ? getProfile(supabase, order.userId) : Promise.resolve(null),
        listOrderItems(supabase, id),
        listHistory(supabase, id),
        order.shippingAddressId ? getAddress(supabase, order.shippingAddressId) : Promise.resolve(null),
        order.billingAddressId ? getAddress(supabase, order.billingAddressId) : Promise.resolve(null),
    ]);
    return {
        order,
        customer,
        shippingAddress: shippingById ?? toAddress(order.shippingAddress),
        billingAddress: billingById ?? (order.billingAddress ? toAddress(order.billingAddress) : null),
        items,
        history,
    };
}
export async function updateOrderStatus(supabase, id, status, note, trackingNumber) {
    const order = await getOrder(supabase, id);
    if (!order)
        throw notFound("Order");
    const patch = { order_status: status };
    if (trackingNumber)
        patch.tracking_number = trackingNumber;
    if (status === "delivered" && order.paymentMethod === "cod")
        patch.payment_status = "paid";
    const updated = await updateOrder(supabase, id, patch);
    await insertHistory(supabase, id, status, note?.trim() || `Order status updated to ${status}.`);
    return updated;
}
export async function markOrderPaid(supabase, id) {
    const order = await getOrder(supabase, id);
    if (!order)
        throw notFound("Order");
    const updated = await updateOrder(supabase, id, { payment_status: "paid" });
    await insertHistory(supabase, id, order.orderStatus, "Payment manually confirmed and marked as paid.");
    return updated;
}
export async function addOrderNote(supabase, id, note) {
    const order = await getOrder(supabase, id);
    if (!order)
        throw notFound("Order");
    const updated = await updateOrder(supabase, id, {
        internal_notes: [note, ...order.internalNotes],
    });
    return updated;
}
export async function cancelOrder(supabase, id, reason) {
    const order = await getOrder(supabase, id);
    if (!order)
        throw notFound("Order");
    const updated = await updateOrder(supabase, id, {
        order_status: "cancelled",
        payment_status: order.paymentStatus === "paid" ? "refunded" : "failed",
    });
    await insertHistory(supabase, id, "cancelled", reason?.trim() || "Order cancelled by administrator.");
    return updated;
}
export async function refundOrder(supabase, id, reason) {
    const order = await getOrder(supabase, id);
    if (!order)
        throw notFound("Order");
    const updated = await updateOrder(supabase, id, {
        payment_status: "refunded",
        order_status: order.orderStatus === "delivered" ? "returned" : order.orderStatus,
    });
    await insertHistory(supabase, id, updated?.orderStatus ?? order.orderStatus, reason?.trim() || "Full refund issued.");
    return updated;
}
export async function bulkUpdateOrderStatus(supabase, ids, status) {
    for (const id of ids) {
        const order = await getOrder(supabase, id);
        if (!order)
            continue;
        await updateOrder(supabase, id, { order_status: status });
        await insertHistory(supabase, id, status, `Bulk updated to ${status}.`);
    }
}
export async function listCustomerOrders(supabase, userId) {
    const orders = await listOrdersByUser(supabase, userId);
    const results = await Promise.all(orders.map(async (order) => ({ order, items: await listOrderItems(supabase, order.id) })));
    return results;
}
export async function getCustomerOrder(supabase, userId, orderId) {
    const order = await getOrder(supabase, orderId);
    if (!order || order.userId !== userId)
        throw notFound("Order");
    return getOrderDetail(supabase, orderId);
}
export { DEFAULT_SETTINGS, getSettings };
