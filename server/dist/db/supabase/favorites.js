export async function listFavorites(supabase, userId) {
    const { data, error } = await supabase
        .from("favorites")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
    if (error)
        throw new Error(`Failed to load favorites: ${error.message}`);
    return (data ?? []).map((row) => ({
        id: row.id,
        userId: row.user_id,
        productId: row.product_id,
        createdAt: row.created_at,
    }));
}
export async function addFavorite(supabase, userId, productId) {
    const { error } = await supabase
        .from("favorites")
        .upsert({ user_id: userId, product_id: productId }, { onConflict: "user_id,product_id" });
    if (error)
        throw new Error(`Failed to add favorite: ${error.message}`);
}
export async function removeFavorite(supabase, userId, productId) {
    const { error } = await supabase
        .from("favorites")
        .delete()
        .eq("user_id", userId)
        .eq("product_id", productId);
    if (error)
        throw new Error(`Failed to remove favorite: ${error.message}`);
}
