export function mapOrder(row) {
    return {
        id: row.id,
        orderNumber: row.order_number,
        userId: row.user_id,
        totalAmount: Number(row.total_amount),
        subtotal: Number(row.subtotal),
        deliveryFee: Number(row.delivery_fee),
        discountAmount: Number(row.discount_amount),
        couponCode: row.coupon_code,
        orderStatus: row.order_status,
        paymentMethod: row.payment_method,
        paymentStatus: row.payment_status,
        shippingAddressId: row.shipping_address_id,
        billingAddressId: row.billing_address_id,
        shippingAddress: row.shipping_address ?? {},
        billingAddress: row.billing_address,
        trackingNumber: row.tracking_number ?? null,
        internalNotes: row.internal_notes ?? [],
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}
export function mapOrderItem(row) {
    return {
        id: row.id,
        orderId: row.order_id,
        productId: row.product_id,
        variantId: row.variant_id,
        sku: row.sku,
        productName: row.product_name,
        variantName: row.variant_name,
        colorName: row.variant_name,
        size: row.size,
        image: row.image,
        quantity: row.quantity,
        price: Number(row.price),
        createdAt: row.created_at,
    };
}
export function mapHistory(row) {
    return {
        id: row.id,
        orderId: row.order_id,
        status: row.status,
        note: row.note,
        createdAt: row.created_at,
    };
}
export async function createOrder(supabase, input) {
    const { data, error } = await supabase
        .from("orders")
        .insert({
        order_number: input.orderNumber,
        user_id: input.userId,
        subtotal: input.subtotal,
        delivery_fee: input.deliveryFee,
        discount_amount: input.discountAmount,
        total_amount: input.totalAmount,
        coupon_code: input.couponCode,
        payment_method: input.paymentMethod,
        payment_status: input.paymentStatus,
        shipping_address: input.shippingAddress,
        billing_address: input.billingAddress,
        shipping_address_id: input.shippingAddressId ?? null,
        billing_address_id: input.billingAddressId ?? null,
    })
        .select("*")
        .single();
    if (error)
        throw new Error(`Failed to create order: ${error.message}`);
    return mapOrder(data);
}
export async function insertOrderItems(supabase, orderId, items) {
    const { error } = await supabase.from("order_items").insert(items.map((item) => ({
        order_id: orderId,
        product_id: item.productId,
        variant_id: item.variantId,
        sku: item.sku,
        product_name: item.productName,
        variant_name: item.variantName,
        size: item.size,
        image: item.image,
        quantity: item.quantity,
        price: item.price,
    })));
    if (error)
        throw new Error(`Failed to save order items: ${error.message}`);
}
export async function insertHistory(supabase, orderId, status, note) {
    const { error } = await supabase
        .from("order_status_history")
        .insert({ order_id: orderId, status, note });
    if (error)
        throw new Error(`Failed to save order history: ${error.message}`);
}
export async function listOrders(supabase) {
    const { data, error } = await supabase
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false });
    if (error)
        throw new Error(`Failed to load orders: ${error.message}`);
    return (data ?? []).map(mapOrder);
}
export async function listOrdersByUser(supabase, userId) {
    const { data, error } = await supabase
        .from("orders")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
    if (error)
        throw new Error(`Failed to load customer orders: ${error.message}`);
    return (data ?? []).map(mapOrder);
}
export async function getOrder(supabase, id) {
    const { data, error } = await supabase.from("orders").select("*").eq("id", id).maybeSingle();
    if (error)
        throw new Error(`Failed to load order: ${error.message}`);
    return data ? mapOrder(data) : null;
}
export async function updateOrder(supabase, id, patch) {
    const { data, error } = await supabase
        .from("orders")
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select("*")
        .maybeSingle();
    if (error)
        throw new Error(`Failed to update order: ${error.message}`);
    return data ? mapOrder(data) : null;
}
export async function listOrderItems(supabase, orderId) {
    const { data, error } = await supabase
        .from("order_items")
        .select("*")
        .eq("order_id", orderId)
        .order("created_at", { ascending: true });
    if (error)
        throw new Error(`Failed to load order items: ${error.message}`);
    return (data ?? []).map(mapOrderItem);
}
export async function listAllOrderItems(supabase) {
    const { data, error } = await supabase.from("order_items").select("*");
    if (error)
        throw new Error(`Failed to load order items: ${error.message}`);
    return (data ?? []).map(mapOrderItem);
}
export async function listHistory(supabase, orderId) {
    const { data, error } = await supabase
        .from("order_status_history")
        .select("*")
        .eq("order_id", orderId)
        .order("created_at", { ascending: true });
    if (error)
        throw new Error(`Failed to load order history: ${error.message}`);
    return (data ?? []).map(mapHistory);
}
