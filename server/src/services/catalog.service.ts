import { Category } from "../models/mongo/Category.js";
import { Product } from "../models/mongo/Product.js";
import { Variant } from "../models/mongo/Variant.js";
import { notFound } from "../lib/errors.js";
import type { StoreProductQuery } from "../validators/product.js";
import {
  serializeCategory,
  serializeStoreProduct,
  type CategoryDTO,
  type StoreProductDTO,
} from "./serializers.js";

type AnyDoc = Record<string, any>;

async function loadStoreProducts(filter: Record<string, unknown> = {}): Promise<StoreProductDTO[]> {
  const products = (await Product.find({ status: "published", ...filter })
    .sort({ isFeatured: -1, createdAt: -1 })
    .lean()) as AnyDoc[];
  if (products.length === 0) return [];

  const productIds = products.map((product) => product._id);
  const variants = (await Variant.find({ product: { $in: productIds }, isActive: true })
    .sort({ createdAt: 1 })
    .lean()) as AnyDoc[];

  const variantsByProduct = new Map<string, AnyDoc[]>();
  for (const variant of variants) {
    const key = String(variant.product);
    const list = variantsByProduct.get(key) ?? [];
    list.push(variant);
    variantsByProduct.set(key, list);
  }

  const result: StoreProductDTO[] = [];
  for (const product of products) {
    const productVariants = variantsByProduct.get(String(product._id)) ?? [];
    if (productVariants.length === 0) continue;
    const siblingDtos = productVariants.map((variant) =>
      serializeStoreProduct(product, variant, []),
    );
    for (const variant of productVariants) {
      result.push(serializeStoreProduct(product, variant, siblingDtos));
    }
  }
  return result;
}

function effectivePrice(product: StoreProductDTO): number {
  return product.salePrice > 0 ? product.salePrice : product.basePrice;
}

export async function listStoreProducts(query: StoreProductQuery): Promise<StoreProductDTO[]> {
  const filter: Record<string, unknown> = {};
  if (query.brand) filter.brand = query.brand;

  const andConditions: Record<string, unknown>[] = [];
  if (query.category) {
    const slugs = query.category
      .split(",")
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean);
    if (slugs.length > 0) andConditions.push({ categorySlug: { $in: slugs } });
  }
  if (query.gender) {
    const genders = query.gender
      .split(",")
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean);
    if (genders.length > 0) andConditions.push({ gender: { $in: genders } });
  }
  if (query.type) andConditions.push({ type: query.type });
  if (query.featured === "true") andConditions.push({ isFeatured: true });
  if (query.featured === "false") andConditions.push({ isFeatured: false });
  if (query.search) {
    const safe = query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(safe, "i");
    andConditions.push({
      $or: [{ name: regex }, { description: regex }, { style: regex }, { tags: regex }],
    });
  }
  if (andConditions.length > 0) filter.$and = andConditions;

  let items = await loadStoreProducts(filter);

  if (query.minPrice !== undefined) {
    items = items.filter((item) => effectivePrice(item) >= query.minPrice!);
  }
  if (query.maxPrice !== undefined) {
    items = items.filter((item) => effectivePrice(item) <= query.maxPrice!);
  }

  switch (query.sort) {
    case "price-asc":
      items.sort((a, b) => effectivePrice(a) - effectivePrice(b));
      break;
    case "price-desc":
      items.sort((a, b) => effectivePrice(b) - effectivePrice(a));
      break;
    case "newest":
      items.sort((a, b) => String(b._id).localeCompare(String(a._id)));
      break;
    default:
      items.sort(
        (a, b) =>
          Number(b.isFeatured) - Number(a.isFeatured) ||
          Number(b.discount) - Number(a.discount),
      );
  }

  return items.slice(0, query.limit);
}

export interface StoreProductDetail {
  product: StoreProductDTO;
  siblings: StoreProductDTO[];
  related: StoreProductDTO[];
}

export async function getStoreProductDetail(slugOrId: string): Promise<StoreProductDetail> {
  let variant = (await Variant.findOne({ slug: slugOrId, isActive: true }).lean()) as AnyDoc | null;
  let product: AnyDoc | null = null;

  if (variant) {
    product = (await Product.findOne({ _id: variant.product, status: "published" }).lean()) as AnyDoc | null;
  } else {
    product = (await Product.findOne({ slug: slugOrId, status: "published" }).lean()) as AnyDoc | null;
    if (product) {
      variant = (await Variant.findOne({ product: product._id, isActive: true })
        .sort({ createdAt: 1 })
        .lean()) as AnyDoc | null;
    }
  }

  if (!product || !variant) throw notFound("Product");

  const productVariants = (await Variant.find({ product: product._id, isActive: true })
    .sort({ createdAt: 1 })
    .lean()) as AnyDoc[];
  const baseSiblings = productVariants.map((item) => serializeStoreProduct(product!, item, []));
  const siblings = productVariants.map((item) =>
    serializeStoreProduct(product!, item, baseSiblings),
  );
  const current = siblings.find((item) => String(item._id) === String(variant!._id)) ?? siblings[0]!;

  const all = await loadStoreProducts();
  const related = all
    .filter(
      (item) =>
        item.productId !== current.productId &&
        (item.categorySlug === current.categorySlug || item.brand === current.brand),
    )
    .slice(0, 8);

  return { product: current, siblings, related };
}

export async function listStoreCategories(): Promise<CategoryDTO[]> {
  const categories = (await Category.find({ status: "active" })
    .sort({ sortOrder: 1, name: 1 })
    .lean()) as AnyDoc[];
  const counts = await Product.aggregate<{ _id: string; count: number }>([
    { $match: { status: "published" } },
    { $group: { _id: "$categorySlug", count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((entry) => [entry._id, entry.count]));
  return categories.map((category) => serializeCategory(category, countMap.get(category.slug) ?? 0));
}

/** Order items (which reference variant ids) joined with catalog data for checkout. */
export async function findVariantsForCheckout(variantIds: string[]): Promise<
  Map<
    string,
    {
      variant: AnyDoc;
      product: AnyDoc;
      salePrice: number;
      basePrice: number;
      stockFor: (size: string) => number;
    }
  >
> {
  const variants = (await Variant.find({ _id: { $in: variantIds } }).lean()) as AnyDoc[];
  const productIds = variants.map((variant) => variant.product);
  const products = (await Product.find({ _id: { $in: productIds } }).lean()) as AnyDoc[];
  const productMap = new Map(products.map((product) => [String(product._id), product]));

  const result = new Map<
    string,
    {
      variant: AnyDoc;
      product: AnyDoc;
      salePrice: number;
      basePrice: number;
      stockFor: (size: string) => number;
    }
  >();

  for (const variant of variants) {
    const product = productMap.get(String(variant.product));
    if (!product) continue;
    const basePrice = Number(variant.basePrice ?? 0);
    const salePrice = Number(variant.salePrice ?? basePrice);
    result.set(String(variant._id), {
      variant,
      product,
      basePrice,
      salePrice: salePrice > 0 ? salePrice : basePrice,
      stockFor: (size: string) =>
        Number((variant.stock ?? []).find((entry: AnyDoc) => entry.size === size)?.stock ?? 0),
    });
  }
  return result;
}
