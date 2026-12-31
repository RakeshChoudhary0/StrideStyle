export function mapUser(row) {
    return {
        id: row.id,
        name: row.name,
        email: row.email,
        phone: row.phone,
        isVerified: row.is_verified,
        verifiedTime: row.is_verified ? row.updated_at : null,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}
export async function listProfiles(supabase) {
    const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false });
    if (error)
        throw new Error(`Failed to list customers: ${error.message}`);
    return (data ?? []).map(mapUser);
}
export async function getProfile(supabase, id) {
    const { data, error } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
    if (error)
        throw new Error(`Failed to load customer: ${error.message}`);
    return data ? mapUser(data) : null;
}
export async function getProfileByEmail(supabase, email) {
    const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .ilike("email", email.trim())
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();
    if (error)
        throw new Error(`Failed to load customer: ${error.message}`);
    return data ? mapUser(data) : null;
}
export async function upsertProfile(supabase, input) {
    const { data, error } = await supabase
        .from("profiles")
        .upsert({
        id: input.id,
        name: input.name,
        email: input.email.trim().toLowerCase(),
        phone: input.phone,
        ...(input.isVerified !== undefined ? { is_verified: input.isVerified } : {}),
        ...(input.passwordHash !== undefined ? { password_hash: input.passwordHash } : {}),
        ...(input.authProvider !== undefined ? { auth_provider: input.authProvider } : {}),
        ...(input.googleSub !== undefined ? { google_sub: input.googleSub } : {}),
        updated_at: new Date().toISOString(),
    }, { onConflict: "id" })
        .select("*")
        .single();
    if (error)
        throw new Error(`Failed to save profile: ${error.message}`);
    return mapUser(data);
}
export async function getProfileByGoogleSub(supabase, sub) {
    const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("google_sub", sub)
        .maybeSingle();
    if (error)
        throw new Error(`Failed to load customer: ${error.message}`);
    return data ? mapUser(data) : null;
}
export async function getProfileRowByEmail(supabase, email) {
    const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .ilike("email", email.trim())
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();
    if (error)
        throw new Error(`Failed to load customer: ${error.message}`);
    return data ? data : null;
}
export async function setProfilePassword(supabase, id, passwordHash) {
    const { error } = await supabase
        .from("profiles")
        .update({ password_hash: passwordHash, updated_at: new Date().toISOString() })
        .eq("id", id);
    if (error)
        throw new Error(`Failed to update password: ${error.message}`);
}
export async function setProfileVerified(supabase, id, verified) {
    const { data, error } = await supabase
        .from("profiles")
        .update({ is_verified: verified, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select("*")
        .single();
    if (error)
        throw new Error(`Failed to update customer verification: ${error.message}`);
    return mapUser(data);
}
export async function updateProfileDetails(supabase, id, patch) {
    const { data, error } = await supabase
        .from("profiles")
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select("*")
        .single();
    if (error)
        throw new Error(`Failed to update profile: ${error.message}`);
    return mapUser(data);
}
