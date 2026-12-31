import type { SupabaseClient } from "@supabase/supabase-js";
import { getSettings as fetchSettings, updateSettings as persistSettings } from "../db/supabase/index.js";
import type { SettingsInput } from "../validators/settings.js";

export async function getStoreSettings(supabase: SupabaseClient) {
  return fetchSettings(supabase);
}

export async function updateStoreSettings(
  supabase: SupabaseClient,
  patch: Partial<SettingsInput>,
) {
  const current = await fetchSettings(supabase);
  return persistSettings(supabase, current, patch);
}
