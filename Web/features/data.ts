/**
 * Storefront data layer. All catalog data comes live from the Fastify API
 * (`/api/v1/store/*`). No product arrays live in the frontend.
 */
import { storeApi } from "@/lib/api";
import type { StoreProductsQuery } from "@/lib/api/storeApi";
import type {
  Category,
  ColorSummary,
  ProductGroup,
  StoreProduct,
  StoreProductDetail,
} from "@/types";

export type ParentType = ProductGroup;
export type ProductType = StoreProduct;
export type ParentColorType = ColorSummary;
export type CategoryType = Category;
export type { StoreProductDetail };

export const fetchProducts = (query: StoreProductsQuery = {}) => storeApi.getProducts(query);

export const fetchProductDetail = (slug: string) => storeApi.getProduct(slug);

export const fetchCategories = () => storeApi.getCategories();

export const fetchSettings = () => storeApi.getSettings();

export async function fetchHomeData() {
  const [featured, arrivals, deals, categories] = await Promise.all([
    storeApi.getProducts({ featured: "true", limit: 8 }),
    storeApi.getProducts({ sort: "newest", limit: 8 }),
    storeApi.getProducts({ sort: "featured", limit: 12 }),
    storeApi.getCategories(),
  ]);
  return {
    featured,
    arrivals,
    deals: deals.filter((item) => item.discount > 0).slice(0, 4),
    categories: categories.slice(0, 6),
  };
}
