import { createClient } from "@supabase/supabase-js";
let cached = null;
/**
 * Service-role Supabase client for server-side reads and writes on profiles,
 * addresses, orders, order_items, payments and settings. Never use this client
 * for auth calls: sign-in calls would replace the service-role session with a
 * user session, and row level security would then block database writes.
 */
export function getSupabase(env) {
    if (cached)
        return cached;
    cached = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    return cached;
}
export function resetSupabaseClient() {
    cached = null;
}
