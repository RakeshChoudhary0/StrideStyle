export function mapAddress(row) {
    return {
        id: row.id,
        userId: row.user_id,
        fullName: row.full_name,
        addressLine1: row.address_line1,
        addressLine2: row.address_line2,
        city: row.city,
        state: row.state,
        pincode: row.pincode,
        country: row.country,
        phone: row.phone,
        type: row.type,
        isDefault: row.is_default,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}
function toRow(input) {
    return {
        ...(input.fullName !== undefined && { full_name: input.fullName }),
        ...(input.addressLine1 !== undefined && { address_line1: input.addressLine1 }),
        ...(input.addressLine2 !== undefined && { address_line2: input.addressLine2 }),
        ...(input.city !== undefined && { city: input.city }),
        ...(input.state !== undefined && { state: input.state }),
        ...(input.pincode !== undefined && { pincode: input.pincode }),
        ...(input.country !== undefined && { country: input.country }),
        ...(input.phone !== undefined && { phone: input.phone }),
        ...(input.type !== undefined && { type: input.type }),
        ...(input.isDefault !== undefined && { is_default: input.isDefault }),
        updated_at: new Date().toISOString(),
    };
}
export async function listAddresses(supabase, userId) {
    const { data, error } = await supabase
        .from("addresses")
        .select("*")
        .eq("user_id", userId)
        .order("is_default", { ascending: false })
        .order("created_at", { ascending: false });
    if (error)
        throw new Error(`Failed to load addresses: ${error.message}`);
    return (data ?? []).map(mapAddress);
}
export async function getAddress(supabase, id) {
    const { data, error } = await supabase.from("addresses").select("*").eq("id", id).maybeSingle();
    if (error)
        throw new Error(`Failed to load address: ${error.message}`);
    return data ? mapAddress(data) : null;
}
export async function createAddress(supabase, userId, input) {
    if (input.isDefault)
        await clearDefaultAddress(supabase, userId);
    const { data, error } = await supabase
        .from("addresses")
        .insert({ user_id: userId, ...toRow(input) })
        .select("*")
        .single();
    if (error)
        throw new Error(`Failed to create address: ${error.message}`);
    return mapAddress(data);
}
export async function updateAddress(supabase, userId, id, input) {
    if (input.isDefault)
        await clearDefaultAddress(supabase, userId);
    const { data, error } = await supabase
        .from("addresses")
        .update(toRow(input))
        .eq("id", id)
        .eq("user_id", userId)
        .select("*")
        .maybeSingle();
    if (error)
        throw new Error(`Failed to update address: ${error.message}`);
    return data ? mapAddress(data) : null;
}
export async function deleteAddress(supabase, userId, id) {
    const { error, count } = await supabase
        .from("addresses")
        .delete({ count: "exact" })
        .eq("id", id)
        .eq("user_id", userId);
    if (error)
        throw new Error(`Failed to delete address: ${error.message}`);
    return (count ?? 0) > 0;
}
async function clearDefaultAddress(supabase, userId) {
    const { error } = await supabase
        .from("addresses")
        .update({ is_default: false })
        .eq("user_id", userId)
        .eq("is_default", true);
    if (error)
        throw new Error(`Failed to reset default address: ${error.message}`);
}
