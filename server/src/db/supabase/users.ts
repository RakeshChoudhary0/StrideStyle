import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProfileRow, UserDTO } from "./types.js";

export function mapUser(row: ProfileRow): UserDTO {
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

export async function listProfiles(supabase: SupabaseClient): Promise<UserDTO[]> {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Failed to list customers: ${error.message}`);
  return ((data ?? []) as ProfileRow[]).map(mapUser);
}

export async function getProfile(supabase: SupabaseClient, id: string): Promise<UserDTO | null> {
  const { data, error } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Failed to load customer: ${error.message}`);
  return data ? mapUser(data as ProfileRow) : null;
}

export async function getProfileByEmail(supabase: SupabaseClient, email: string): Promise<UserDTO | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .ilike("email", email.trim())
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Failed to load customer: ${error.message}`);
  return data ? mapUser(data as ProfileRow) : null;
}

export async function upsertProfile(
  supabase: SupabaseClient,
  input: {
    id: string;
    name: string;
    email: string;
    phone: string;
    isVerified?: boolean;
    passwordHash?: string | null;
    authProvider?: "password" | "google";
    googleSub?: string | null;
  },
): Promise<UserDTO> {
  const { data, error } = await supabase
    .from("profiles")
    .upsert(
      {
        id: input.id,
        name: input.name,
        email: input.email.trim().toLowerCase(),
        phone: input.phone,
        ...(input.isVerified !== undefined ? { is_verified: input.isVerified } : {}),
        ...(input.passwordHash !== undefined ? { password_hash: input.passwordHash } : {}),
        ...(input.authProvider !== undefined ? { auth_provider: input.authProvider } : {}),
        ...(input.googleSub !== undefined ? { google_sub: input.googleSub } : {}),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" },
    )
    .select("*")
    .single();
  if (error) throw new Error(`Failed to save profile: ${error.message}`);
  return mapUser(data as ProfileRow);
}

export async function getProfileByGoogleSub(
  supabase: SupabaseClient,
  sub: string,
): Promise<UserDTO | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("google_sub", sub)
    .maybeSingle();
  if (error) throw new Error(`Failed to load customer: ${error.message}`);
  return data ? mapUser(data as ProfileRow) : null;
}

export async function getProfileRowByEmail(
  supabase: SupabaseClient,
  email: string,
): Promise<ProfileRow | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .ilike("email", email.trim())
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Failed to load customer: ${error.message}`);
  return data ? (data as ProfileRow) : null;
}

export async function setProfilePassword(
  supabase: SupabaseClient,
  id: string,
  passwordHash: string,
): Promise<void> {
  const { error } = await supabase
    .from("profiles")
    .update({ password_hash: passwordHash, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(`Failed to update password: ${error.message}`);
}

export async function setProfileVerified(
  supabase: SupabaseClient,
  id: string,
  verified: boolean,
): Promise<UserDTO> {
  const { data, error } = await supabase
    .from("profiles")
    .update({ is_verified: verified, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw new Error(`Failed to update customer verification: ${error.message}`);
  return mapUser(data as ProfileRow);
}

export async function updateProfileDetails(
  supabase: SupabaseClient,
  id: string,
  patch: { name?: string; phone?: string; email?: string },
): Promise<UserDTO> {
  const { data, error } = await supabase
    .from("profiles")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw new Error(`Failed to update profile: ${error.message}`);
  return mapUser(data as ProfileRow);
}
