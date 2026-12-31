export async function createCustomerSession(supabase, userId, tokenHash, expiresAt) {
    const { error } = await supabase.from("customer_sessions").insert({
        user_id: userId,
        token_hash: tokenHash,
        expires_at: expiresAt,
    });
    if (error)
        throw new Error(`Failed to create session: ${error.message}`);
}
export async function findCustomerSession(supabase, tokenHash) {
    const { data, error } = await supabase
        .from("customer_sessions")
        .select("*")
        .eq("token_hash", tokenHash)
        .maybeSingle();
    if (error)
        throw new Error(`Failed to load session: ${error.message}`);
    return data ? data : null;
}
export async function revokeCustomerSession(supabase, tokenHash) {
    const { error } = await supabase
        .from("customer_sessions")
        .update({ revoked_at: new Date().toISOString() })
        .eq("token_hash", tokenHash)
        .is("revoked_at", null);
    if (error)
        throw new Error(`Failed to revoke session: ${error.message}`);
}
export async function revokeAllCustomerSessions(supabase, userId) {
    const { error } = await supabase
        .from("customer_sessions")
        .update({ revoked_at: new Date().toISOString() })
        .eq("user_id", userId)
        .is("revoked_at", null);
    if (error)
        throw new Error(`Failed to revoke sessions: ${error.message}`);
}
