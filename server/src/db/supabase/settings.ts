import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_SETTINGS, type SettingsRow, type StoreSettingsDTO } from "./types.js";

export function mapSettings(row: SettingsRow): StoreSettingsDTO {
  return {
    storeName: row.store_name,
    storeTagline: row.store_tagline,
    logoUrl: row.logo_url,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    gstNumber: row.gst_number,
    address: row.address,
    city: row.city,
    state: row.state,
    pincode: row.pincode,
    freeDeliveryThreshold: Number(row.free_delivery_threshold),
    flatShippingFee: Number(row.flat_shipping_fee),
    estimatedDeliveryDays: row.estimated_delivery_days,
    enableCOD: row.enable_cod,
    enableUPI: row.enable_upi,
    enableCard: row.enable_card,
    enableNetBanking: row.enable_netbanking,
    lowStockThreshold: row.low_stock_threshold,
    emailOnNewOrder: row.email_on_new_order,
    emailOnLowStock: row.email_on_low_stock,
    dailySummaryEmail: row.daily_summary_email,
  };
}

export async function getSettings(supabase: SupabaseClient): Promise<StoreSettingsDTO> {
  const { data, error } = await supabase.from("store_settings").select("*").eq("id", 1).maybeSingle();
  if (error) throw new Error(`Failed to load store settings: ${error.message}`);
  return data ? mapSettings(data as SettingsRow) : { ...DEFAULT_SETTINGS };
}

export async function updateSettings(
  supabase: SupabaseClient,
  current: StoreSettingsDTO,
  patch: Partial<StoreSettingsDTO>,
): Promise<StoreSettingsDTO> {
  const next = { ...current, ...patch };
  const { data, error } = await supabase
    .from("store_settings")
    .upsert(
      {
        id: 1,
        store_name: next.storeName,
        store_tagline: next.storeTagline,
        logo_url: next.logoUrl,
        contact_email: next.contactEmail,
        contact_phone: next.contactPhone,
        gst_number: next.gstNumber,
        address: next.address,
        city: next.city,
        state: next.state,
        pincode: next.pincode,
        free_delivery_threshold: next.freeDeliveryThreshold,
        flat_shipping_fee: next.flatShippingFee,
        estimated_delivery_days: next.estimatedDeliveryDays,
        enable_cod: next.enableCOD,
        enable_upi: next.enableUPI,
        enable_card: next.enableCard,
        enable_netbanking: next.enableNetBanking,
        low_stock_threshold: next.lowStockThreshold,
        email_on_new_order: next.emailOnNewOrder,
        email_on_low_stock: next.emailOnLowStock,
        daily_summary_email: next.dailySummaryEmail,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" },
    )
    .select("*")
    .single();
  if (error) throw new Error(`Failed to save store settings: ${error.message}`);
  return mapSettings(data as SettingsRow);
}
