import type { CategoryDoc } from "../models/mongo/Category.js";
import type { CouponDoc } from "../models/mongo/Coupon.js";
import type { ProductDoc } from "../models/mongo/Product.js";
import type { VariantDoc } from "../models/mongo/Variant.js";

export interface StockDTO {
  size: string;
  stock: number;
}

export interface VariantDTO {
  _id: string;
  parent: string;
  name: string;
  slug: string;
  sku: string;
  color: string;
  colorName: string;
  basePrice: number;
  salePrice: number;
  discount: number;
  images: string[];
  sizes: string[];
  stock: StockDTO[];
  isFreeDelivery: boolean;
  isActive: boolean;
}

export interface ColorSummaryDTO {
  colorName: string;
  hex: string;
  productSlug: string;
}

export interface ProductGroupDTO {
  _id: string;
  name: string;
  description: string;
  parentSlug: string;
  categorySlug: string;
  brand: string;
  gender: string;
  type: string;
  style: string;
  tags: string[];
  isFeatured: boolean;
  status: string;
  totalColors: ColorSummaryDTO[];
  variants: VariantDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface StoreProductDTO extends VariantDTO {
  productId: string;
  parentId: string;
  productName: string;
  parentSlug: string;
  brand: string;
  categorySlug: string;
  gender: string;
  type: string;
  style: string;
  description: string;
  isFeatured: boolean;
  totalColors: ColorSummaryDTO[];
}

export interface CategoryDTO {
  id: string;
  _id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  brand: string | null;
  status: string;
  sortOrder: number;
  productCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CouponDTO {
  id: string;
  _id: string;
  code: string;
  description: string;
  type: string;
  value: number;
  minOrderAmount: number;
  maxDiscountAmount: number | null;
  usageCount: number;
  usageLimit: number;
  validFrom: string;
  validUntil: string;
  isActive: boolean;
  createdAt: string;
}

export function computeDiscount(basePrice: number, salePrice: number): number {
  if (basePrice <= 0 || salePrice >= basePrice) return 0;
  return Math.round(((basePrice - salePrice) / basePrice) * 100);
}

export function serializeVariant(variant: VariantDoc | Record<string, any>, product: ProductDoc | Record<string, any>): VariantDTO {
  const v = variant as Record<string, any>;
  const p = product as Record<string, any>;
  const stock: StockDTO[] = (v.stock ?? []).map((entry: any) => ({
    size: entry.size,
    stock: entry.stock,
  }));
  const basePrice = Number(v.basePrice ?? 0);
  const salePrice = Number(v.salePrice ?? basePrice);
  return {
    _id: String(v._id),
    parent: String(p._id),
    name: `${p.name} - ${v.colorName}`,
    slug: v.slug,
    sku: v.sku,
    color: v.color,
    colorName: v.colorName,
    basePrice,
    salePrice,
    discount: computeDiscount(basePrice, salePrice),
    images: v.images ?? [],
    sizes: stock.map((entry) => entry.size),
    stock,
    isFreeDelivery: Boolean(v.isFreeDelivery),
    isActive: v.isActive !== false,
  };
}

export function serializeProductGroup(
  product: ProductDoc | Record<string, any>,
  variants: Array<VariantDoc | Record<string, any>>,
): ProductGroupDTO {
  const p = product as Record<string, any>;
  const serialized = variants.map((variant) => serializeVariant(variant, p));
  return {
    _id: String(p._id),
    name: p.name,
    description: p.description ?? "",
    parentSlug: p.slug,
    categorySlug: p.categorySlug,
    brand: p.brand,
    gender: p.gender,
    type: p.type,
    style: p.style ?? "",
    tags: p.tags ?? [],
    isFeatured: Boolean(p.isFeatured),
    status: p.status,
    totalColors: serialized.map((variant) => ({
      colorName: variant.colorName,
      hex: variant.color,
      productSlug: variant.slug,
    })),
    variants: serialized,
    createdAt: toIso(p.createdAt),
    updatedAt: toIso(p.updatedAt),
  };
}

export function serializeStoreProduct(
  product: ProductDoc | Record<string, any>,
  variant: VariantDoc | Record<string, any>,
  siblings: VariantDTO[],
): StoreProductDTO {
  const p = product as Record<string, any>;
  const v = serializeVariant(variant, p);
  return {
    ...v,
    productId: String(p._id),
    parentId: String(p._id),
    productName: p.name,
    parentSlug: p.slug,
    brand: p.brand,
    categorySlug: p.categorySlug,
    gender: p.gender,
    type: p.type,
    style: p.style ?? "",
    description: p.description ?? "",
    isFeatured: Boolean(p.isFeatured),
    totalColors: siblings.map((item) => ({
      colorName: item.colorName,
      hex: item.color,
      productSlug: item.slug,
    })),
  };
}

export function serializeCategory(category: CategoryDoc | Record<string, any>, productCount = 0): CategoryDTO {
  const c = category as Record<string, any>;
  const id = String(c._id ?? c.id);
  return {
    id,
    _id: id,
    name: c.name,
    slug: c.slug,
    description: c.description ?? "",
    image: c.image ?? "",
    brand: c.brand ?? null,
    status: c.status,
    sortOrder: c.sortOrder ?? 0,
    productCount,
    createdAt: toIso(c.createdAt),
    updatedAt: toIso(c.updatedAt),
  };
}

export function serializeCoupon(coupon: CouponDoc | Record<string, any>): CouponDTO {
  const c = coupon as Record<string, any>;
  const id = String(c._id ?? c.id);
  return {
    id,
    _id: id,
    code: c.code,
    description: c.description ?? "",
    type: c.type,
    value: c.value,
    minOrderAmount: c.minOrderAmount ?? 0,
    maxDiscountAmount: c.maxDiscountAmount ?? null,
    usageCount: c.usageCount ?? 0,
    usageLimit: c.usageLimit ?? 0,
    validFrom: toIso(c.validFrom),
    validUntil: toIso(c.validUntil),
    isActive: Boolean(c.isActive),
    createdAt: toIso(c.createdAt),
  };
}

function toIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string") return value;
  return new Date(0).toISOString();
}
