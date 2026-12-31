import type { SupabaseClient } from "@supabase/supabase-js";
import type { AddressDTO, AddressRow } from "./types.js";
import type { AddressInput } from "../../validators/checkout.js";

export function mapAddress(row: AddressRow): AddressDTO {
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

function toRow(input: Partial<AddressInput>) {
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

export async function listAddresses(
  supabase: SupabaseClient,
  userId: string,
): Promise<AddressDTO[]> {
  const { data, error } = await supabase
    .from("addresses")
    .select("*")
    .eq("user_id", userId)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Failed to load addresses: ${error.message}`);
  return ((data ?? []) as AddressRow[]).map(mapAddress);
}

export async function getAddress(
  supabase: SupabaseClient,
  id: string,
): Promise<AddressDTO | null> {
  const { data, error } = await supabase.from("addresses").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Failed to load address: ${error.message}`);
  return data ? mapAddress(data as AddressRow) : null;
}

export async function createAddress(
  supabase: SupabaseClient,
  userId: string,
  input: AddressInput,
): Promise<AddressDTO> {
  if (input.isDefault) await clearDefaultAddress(supabase, userId);
  const { data, error } = await supabase
    .from("addresses")
    .insert({ user_id: userId, ...toRow(input) })
    .select("*")
    .single();
  if (error) throw new Error(`Failed to create address: ${error.message}`);
  return mapAddress(data as AddressRow);
}

export async function updateAddress(
  supabase: SupabaseClient,
  userId: string,
  id: string,
  input: Partial<AddressInput>,
): Promise<AddressDTO | null> {
  if (input.isDefault) await clearDefaultAddress(supabase, userId);
  const { data, error } = await supabase
    .from("addresses")
    .update(toRow(input))
    .eq("id", id)
    .eq("user_id", userId)
    .select("*")
    .maybeSingle();
  if (error) throw new Error(`Failed to update address: ${error.message}`);
  return data ? mapAddress(data as AddressRow) : null;
}

export async function deleteAddress(
  supabase: SupabaseClient,
  userId: string,
  id: string,
): Promise<boolean> {
  const { error, count } = await supabase
    .from("addresses")
    .delete({ count: "exact" })
    .eq("id", id)
    .eq("user_id", userId);
  if (error) throw new Error(`Failed to delete address: ${error.message}`);
  return (count ?? 0) > 0;
}

async function clearDefaultAddress(supabase: SupabaseClient, userId: string): Promise<void> {
  const { error } = await supabase
    .from("addresses")
    .update({ is_default: false })
    .eq("user_id", userId)
    .eq("is_default", true);
  if (error) throw new Error(`Failed to reset default address: ${error.message}`);
}
