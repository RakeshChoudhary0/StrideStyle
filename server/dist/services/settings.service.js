import { getSettings as fetchSettings, updateSettings as persistSettings } from "../db/supabase/index.js";
export async function getStoreSettings(supabase) {
    return fetchSettings(supabase);
}
export async function updateStoreSettings(supabase, patch) {
    const current = await fetchSettings(supabase);
    return persistSettings(supabase, current, patch);
}
