import type { SupabaseClient } from "@supabase/supabase-js";
import type { FavoriteRow } from "./types.js";

export interface FavoriteDTO {
  id: string;
  userId: string;
  productId: string;
  createdAt: string;
}

export async function listFavorites(supabase: SupabaseClient, userId: string): Promise<FavoriteDTO[]> {
  const { data, error } = await supabase
    .from("favorites")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Failed to load favorites: ${error.message}`);
  return ((data ?? []) as FavoriteRow[]).map((row) => ({
    id: row.id,
    userId: row.user_id,
    productId: row.product_id,
    createdAt: row.created_at,
  }));
}

export async function addFavorite(
  supabase: SupabaseClient,
  userId: string,
  productId: string,
): Promise<void> {
  const { error } = await supabase
    .from("favorites")
    .upsert({ user_id: userId, product_id: productId }, { onConflict: "user_id,product_id" });
  if (error) throw new Error(`Failed to add favorite: ${error.message}`);
}

export async function removeFavorite(
  supabase: SupabaseClient,
  userId: string,
  productId: string,
): Promise<void> {
  const { error } = await supabase
    .from("favorites")
    .delete()
    .eq("user_id", userId)
    .eq("product_id", productId);
  if (error) throw new Error(`Failed to remove favorite: ${error.message}`);
}
