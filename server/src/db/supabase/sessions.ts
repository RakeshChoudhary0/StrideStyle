import type { SupabaseClient } from "@supabase/supabase-js";

export interface CustomerSessionRow {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: string;
  created_at: string;
  revoked_at: string | null;
}

export async function createCustomerSession(
  supabase: SupabaseClient,
  userId: string,
  tokenHash: string,
  expiresAt: string,
): Promise<void> {
  const { error } = await supabase.from("customer_sessions").insert({
    user_id: userId,
    token_hash: tokenHash,
    expires_at: expiresAt,
  });
  if (error) throw new Error(`Failed to create session: ${error.message}`);
}

export async function findCustomerSession(
  supabase: SupabaseClient,
  tokenHash: string,
): Promise<CustomerSessionRow | null> {
  const { data, error } = await supabase
    .from("customer_sessions")
    .select("*")
    .eq("token_hash", tokenHash)
    .maybeSingle();
  if (error) throw new Error(`Failed to load session: ${error.message}`);
  return data ? (data as CustomerSessionRow) : null;
}

export async function revokeCustomerSession(
  supabase: SupabaseClient,
  tokenHash: string,
): Promise<void> {
  const { error } = await supabase
    .from("customer_sessions")
    .update({ revoked_at: new Date().toISOString() })
    .eq("token_hash", tokenHash)
    .is("revoked_at", null);
  if (error) throw new Error(`Failed to revoke session: ${error.message}`);
}

export async function revokeAllCustomerSessions(
  supabase: SupabaseClient,
  userId: string,
): Promise<void> {
  const { error } = await supabase
    .from("customer_sessions")
    .update({ revoked_at: new Date().toISOString() })
    .eq("user_id", userId)
    .is("revoked_at", null);
  if (error) throw new Error(`Failed to revoke sessions: ${error.message}`);
}
