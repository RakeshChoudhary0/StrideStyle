export function mapPayment(row) {
    return {
        id: row.id,
        orderId: row.order_id,
        provider: row.provider,
        providerOrderId: row.provider_order_id,
        providerPaymentId: row.provider_payment_id,
        amount: Number(row.amount),
        currency: row.currency,
        status: row.status,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}
export async function createPayment(supabase, input) {
    const { data, error } = await supabase
        .from("payments")
        .insert({
        order_id: input.orderId,
        provider: input.provider,
        amount: input.amount,
        status: input.status,
        provider_order_id: input.providerOrderId ?? null,
    })
        .select("*")
        .single();
    if (error)
        throw new Error(`Failed to create payment: ${error.message}`);
    return mapPayment(data);
}
export async function getPaymentByOrder(supabase, orderId) {
    const { data, error } = await supabase
        .from("payments")
        .select("*")
        .eq("order_id", orderId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
    if (error)
        throw new Error(`Failed to load payment: ${error.message}`);
    return data ? mapPayment(data) : null;
}
export async function updatePaymentForOrder(supabase, orderId, patch) {
    const { data, error } = await supabase
        .from("payments")
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq("order_id", orderId)
        .select("*")
        .maybeSingle();
    if (error)
        throw new Error(`Failed to update payment: ${error.message}`);
    return data ? mapPayment(data) : null;
}
