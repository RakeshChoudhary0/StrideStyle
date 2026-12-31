/**
 * Category showcase data comes from the live catalog API.
 * Kept as a small adapter so home/category UI can render one consistent shape.
 */
import { storeApi } from "@/lib/api";
import type { Category, GenderType } from "@/types";

export interface CategoryCardType {
  id: string;
  title: string;
  categorySlug: string;
  gender: GenderType;
  type: string;
  style: string;
  count: string;
  linkUrl: string;
  imgUrl: string;
}

export function toCategoryCard(category: Category): CategoryCardType {
  return {
    id: category.id,
    title: category.name,
    categorySlug: category.slug,
    gender: "unisex",
    type: "Apparel",
    style: category.brand ?? "Stride Style",
    count: `${category.productCount} ${category.productCount === 1 ? "Item" : "Items"}`,
    linkUrl: `/store?category=${category.slug}`,
    imgUrl: category.image,
  };
}

export async function fetchCategoryCards(): Promise<CategoryCardType[]> {
  const categories = await storeApi.getCategories();
  return categories.map(toCategoryCard);
}
