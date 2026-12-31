export async function getOtpCode(supabase, email, purpose) {
    const { data, error } = await supabase
        .from("otp_codes")
        .select("*")
        .ilike("email", email.trim())
        .eq("purpose", purpose)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
    if (error)
        throw new Error(`Failed to load OTP: ${error.message}`);
    return data ? data : null;
}
export async function upsertOtpCode(supabase, row) {
    // Delete any existing unconsumed code for this email+purpose, then insert fresh.
    await supabase
        .from("otp_codes")
        .delete()
        .ilike("email", row.email.trim())
        .eq("purpose", row.purpose)
        .is("consumed_at", null);
    const { data, error } = await supabase
        .from("otp_codes")
        .insert({
        email: row.email.trim().toLowerCase(),
        purpose: row.purpose,
        code_hash: row.codeHash,
        expires_at: row.expiresAt,
        attempts: row.attempts ?? 0,
        last_sent_at: row.lastSentAt,
        send_count: row.sendCount,
        window_started_at: row.windowStartedAt,
        consumed_at: row.consumedAt,
    })
        .select("*")
        .single();
    if (error)
        throw new Error(`Failed to save OTP: ${error.message}`);
    return data;
}
export async function incrementOtpAttempts(supabase, id) {
    const { data } = await supabase.from("otp_codes").select("attempts").eq("id", id).single();
    const next = (data?.attempts ?? 0) + 1;
    const { error } = await supabase.from("otp_codes").update({ attempts: next }).eq("id", id);
    if (error)
        throw new Error(`Failed to update OTP attempts: ${error.message}`);
}
export async function consumeOtpCode(supabase, id) {
    const { error } = await supabase
        .from("otp_codes")
        .update({ consumed_at: new Date().toISOString() })
        .eq("id", id)
        .is("consumed_at", null);
    if (error)
        throw new Error(`Failed to consume OTP: ${error.message}`);
}
export async function deleteOtpCode(supabase, email, purpose, codeHash) {
    let q = supabase.from("otp_codes").delete().ilike("email", email.trim()).eq("purpose", purpose);
    if (codeHash)
        q = q.eq("code_hash", codeHash);
    const { error } = await q;
    if (error)
        throw new Error(`Failed to delete OTP: ${error.message}`);
}
