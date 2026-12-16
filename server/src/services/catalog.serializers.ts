import type { categories, productVariants, products } from '../db/schema/index.js';

/**
 * Wire shapes. These mirror src/types/index.ts and the return types of
 * src/services/api.ts exactly: no extra fields, catalog entities expose `_id`,
 * timestamps leave as ISO-8601 UTC strings (the dashboard revives them).
 */

export interface CategoryDto {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  status: 'active' | 'inactive';
  createdAt: string;
}

export interface CategoryWithCountDto extends CategoryDto {
  productCount: number;
}

export interface StockDto {
  size: string;
  stock: number;
}

export interface VariantDto {
  _id: string;
  parent: string;
  name: string;
  slug: string;
  color: string;
  colorName: string;
  basePrice: number;
  salePrice: number;
  discount: number;
  images: string[];
  sizes: string[];
  stock: StockDto[];
  isFreeDelivery: boolean;
}

export interface ParentDto {
  _id: string;
  name: string;
  description: string;
  parentSlug: string;
  categorySlug: string;
  gender: 'mens' | 'womens' | 'unisex';
  type: 'Topwear' | 'Bottomwear';
  style: string;
  totalColors: { colorName: string; hex: string; productSlug: string }[];
  isFeatured: boolean;
  status: 'published' | 'draft' | 'archived';
  createdAt: string;
}

export interface ProductGroupDto {
  parent: ParentDto;
  variants: VariantDto[];
}

type CategoryRow = typeof categories.$inferSelect;
type CategoryShape = Pick<
  CategoryRow,
  'id' | 'name' | 'slug' | 'description' | 'image' | 'status' | 'createdAt'
>;
type ProductRow = typeof products.$inferSelect;
type VariantRow = typeof productVariants.$inferSelect;

/** Apparel sizes sort naturally, then anything custom alphabetically. */
const SIZE_ORDER = ['S', 'M', 'L', 'XL', 'XXL'];

export function sortStock(entries: StockDto[]): StockDto[] {
  return [...entries].sort((a, b) => {
    const aIndex = SIZE_ORDER.indexOf(a.size);
    const bIndex = SIZE_ORDER.indexOf(b.size);
    const aRank = aIndex === -1 ? SIZE_ORDER.length : aIndex;
    const bRank = bIndex === -1 ? SIZE_ORDER.length : bIndex;
    if (aRank !== bRank) {
      return aRank - bRank;
    }
    return a.size.localeCompare(b.size);
  });
}

export function toCategoryDto(row: CategoryShape): CategoryDto {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    image: row.image,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toCategoryWithCountDto(row: CategoryShape, productCount: number): CategoryWithCountDto {
  return { ...toCategoryDto(row), productCount };
}

export function toVariantDto(row: VariantRow, stock: StockDto[]): VariantDto {
  const sorted = sortStock(stock);
  return {
    _id: row.id,
    parent: row.productId,
    name: row.name,
    slug: row.slug,
    color: row.color,
    colorName: row.colorName,
    basePrice: row.basePrice,
    salePrice: row.salePrice ?? 0,
    discount: row.discount,
    images: row.images,
    sizes: sorted.map((entry) => entry.size),
    stock: sorted,
    isFreeDelivery: row.isFreeDelivery,
  };
}

export function toParentDto(row: ProductRow, variants: VariantDto[]): ParentDto {
  return {
    _id: row.id,
    name: row.name,
    description: row.description,
    parentSlug: row.parentSlug,
    categorySlug: row.categorySlug,
    gender: row.gender,
    type: row.type,
    style: row.style,
    // Derived from the variants on every read, never stored.
    totalColors: variants.map((variant) => ({
      colorName: variant.colorName,
      hex: variant.color,
      productSlug: variant.slug,
    })),
    isFeatured: row.isFeatured,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toProductGroupDto(
  parent: ProductRow,
  variants: VariantDto[],
): ProductGroupDto {
  return { parent: toParentDto(parent, variants), variants };
}
