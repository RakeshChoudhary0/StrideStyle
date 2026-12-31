import { Product } from "../models/mongo/Product.js";
import { Variant } from "../models/mongo/Variant.js";
import { badRequest, conflict, notFound } from "../lib/errors.js";
import { slugify } from "../validators/common.js";
import {
  variantSku,
  variantSlug,
  type ProductFilters,
  type SaveProductInput,
  type VariantInput,
} from "../validators/product.js";
import {
  computeDiscount,
  serializeProductGroup,
  type ProductGroupDTO,
} from "./serializers.js";

type AnyDoc = Record<string, any>;

function deriveSalePrice(input: VariantInput): number {
  if (input.salePrice !== undefined) {
    return Math.min(input.salePrice, input.basePrice);
  }
  return Math.round(input.basePrice * (1 - input.discount / 100));
}

async function uniqueSlug(base: string, excludeId?: string): Promise<string> {
  let candidate = slugify(base);
  if (!candidate) candidate = `product-${Date.now()}`;
  let suffix = 1;
  for (;;) {
    const query: Record<string, unknown> = { slug: candidate };
    if (excludeId) query._id = { $ne: excludeId };
    const clash = await Product.findOne(query).lean();
    if (!clash) return candidate;
    suffix += 1;
    candidate = `${slugify(base)}-${suffix}`;
  }
}

async function uniqueVariantSku(base: string, excludeId?: string): Promise<string> {
  let candidate = base.toUpperCase();
  let suffix = 1;
  for (;;) {
    const query: Record<string, unknown> = { sku: candidate };
    if (excludeId) query._id = { $ne: excludeId };
    const clash = await Variant.findOne(query).lean();
    if (!clash) return candidate;
    suffix += 1;
    candidate = `${base.toUpperCase()}-${suffix}`;
  }
}

async function uniqueVariantSlug(base: string, excludeId?: string): Promise<string> {
  let candidate = base;
  let suffix = 1;
  for (;;) {
    const query: Record<string, unknown> = { slug: candidate };
    if (excludeId) query._id = { $ne: excludeId };
    const clash = await Variant.findOne(query).lean();
    if (!clash) return candidate;
    suffix += 1;
    candidate = `${base}-${suffix}`;
  }
}

async function loadGroup(product: AnyDoc): Promise<ProductGroupDTO> {
  const variants = (await Variant.find({ product: product._id }).sort({ createdAt: 1 }).lean()) as AnyDoc[];
  return serializeProductGroup(product, variants);
}

export async function listProducts(
  filters: ProductFilters,
  lowStockThreshold = 5,
): Promise<ProductGroupDTO[]> {
  const query: Record<string, unknown> = {};
  if (filters.status && filters.status !== "all") query.status = filters.status;
  if (filters.categorySlug) query.categorySlug = filters.categorySlug.toLowerCase();
  if (filters.gender && filters.gender !== "all") query.gender = filters.gender;
  if (filters.type && filters.type !== "all") query.type = filters.type;
  if (filters.brand) query.brand = filters.brand;
  if (filters.featured === "featured") query.isFeatured = true;
  if (filters.featured === "standard") query.isFeatured = false;
  if (filters.search) {
    const safe = filters.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(safe, "i");
    query.$or = [{ name: regex }, { slug: regex }, { categorySlug: regex }, { style: regex }];
  }

  const products = (await Product.find(query).sort({ createdAt: -1 }).lean()) as AnyDoc[];
  const groups = await Promise.all(products.map((product) => loadGroup(product)));

  if (!filters.stockStatus || filters.stockStatus === "all") return groups;

  return groups.filter((group) => {
    const total = group.variants.reduce(
      (sum, variant) => sum + variant.stock.reduce((acc, entry) => acc + entry.stock, 0),
      0,
    );
    const hasLow = group.variants.some((variant) =>
      variant.stock.some((entry) => entry.stock > 0 && entry.stock <= lowStockThreshold),
    );
    if (filters.stockStatus === "out") return total === 0;
    if (filters.stockStatus === "in_stock") return total > 0;
    if (filters.stockStatus === "low") return hasLow;
    return true;
  });
}

export async function getProductGroup(idOrSlug: string): Promise<ProductGroupDTO> {
  const isObjectId = /^[a-fA-F0-9]{24}$/.test(idOrSlug);
  const product = (await Product.findOne(
    isObjectId ? { _id: idOrSlug } : { slug: idOrSlug.toLowerCase() },
  ).lean()) as AnyDoc | null;
  if (!product) throw notFound("Product");
  return loadGroup(product);
}

export async function createProduct(input: SaveProductInput): Promise<ProductGroupDTO> {
  if (!input.parentSlug && !input.name) throw badRequest("Product name is required.");
  const slug = await uniqueSlug(input.parentSlug || input.name);
  const product = await Product.create({
    name: input.name,
    slug,
    description: input.description,
    categorySlug: input.categorySlug,
    brand: input.brand,
    gender: input.gender,
    type: input.type,
    style: input.style,
    tags: input.tags,
    isFeatured: input.isFeatured,
    status: input.status,
  });

  try {
    for (const variant of input.variants) await createVariant(String(product._id), slug, variant);
  } catch (error) {
    await Variant.deleteMany({ product: product._id });
    await Product.deleteOne({ _id: product._id });
    throw error;
  }
  return loadGroup(product.toObject());
}

async function createVariant(productId: string, parentSlug: string, input: VariantInput) {
  const baseSlug = variantSlug(parentSlug, input.colorName);
  const slug = await uniqueVariantSlug(baseSlug);
  const requestedSku = input.sku?.trim() ? input.sku : variantSku(parentSlug, input.colorName);
  const sku = await uniqueVariantSku(requestedSku);
  const salePrice = deriveSalePrice(input);
  return Variant.create({
    product: productId,
    sku,
    slug,
    colorName: input.colorName,
    color: input.color,
    basePrice: input.basePrice,
    salePrice,
    discount: computeDiscount(input.basePrice, salePrice),
    images: input.images,
    stock: input.stock,
    isFreeDelivery: input.isFreeDelivery,
    isActive: input.isActive,
  });
}

export async function updateProduct(id: string, input: SaveProductInput): Promise<ProductGroupDTO> {
  const existing = (await Product.findById(id).lean()) as AnyDoc | null;
  if (!existing) throw notFound("Product");

  const slug =
    input.parentSlug && input.parentSlug !== existing.slug
      ? await uniqueSlug(input.parentSlug, id)
      : existing.slug;

  await Product.findByIdAndUpdate(
    id,
    {
      $set: {
        name: input.name,
        slug,
        description: input.description,
        categorySlug: input.categorySlug,
        brand: input.brand,
        gender: input.gender,
        type: input.type,
        style: input.style,
        tags: input.tags,
        isFeatured: input.isFeatured,
        status: input.status,
      },
    },
    { new: true },
  );

  const keptIds: string[] = [];
  for (const variant of input.variants) {
    if (variant._id) {
      const current = (await Variant.findById(variant._id).lean()) as AnyDoc | null;
      if (!current || String(current.product) !== id) continue;
      const baseSlug =
        current.colorName !== variant.colorName || existing.slug !== slug
          ? variantSlug(slug, variant.colorName)
          : current.slug;
      const variantSlugValue =
        baseSlug !== current.slug ? await uniqueVariantSlug(baseSlug, variant._id) : current.slug;
      const sku = variant.sku?.trim() ? await uniqueVariantSku(variant.sku, variant._id) : current.sku;
      const salePrice = deriveSalePrice(variant);
      await Variant.findByIdAndUpdate(variant._id, {
        $set: {
          slug: variantSlugValue,
          sku,
          colorName: variant.colorName,
          color: variant.color,
          basePrice: variant.basePrice,
          salePrice,
          discount: computeDiscount(variant.basePrice, salePrice),
          images: variant.images,
          stock: variant.stock,
          isFreeDelivery: variant.isFreeDelivery,
          isActive: variant.isActive,
        },
      });
      keptIds.push(variant._id);
    } else {
      const created = await createVariant(id, slug, variant);
      keptIds.push(String(created._id));
    }
  }

  await Variant.deleteMany({ product: id, _id: { $nin: keptIds } });
  return getProductGroup(id);
}

export async function deleteProduct(id: string): Promise<void> {
  const product = await Product.findByIdAndDelete(id).lean();
  if (!product) throw notFound("Product");
  await Variant.deleteMany({ product: id });
}

export async function duplicateProduct(id: string): Promise<ProductGroupDTO> {
  const source = await getProductGroup(id);
  const newSlug = await uniqueSlug(`${source.parentSlug}-copy`);
  return createProduct({
    name: `${source.name} (Copy)`,
    description: source.description,
    parentSlug: newSlug,
    categorySlug: source.categorySlug,
    brand: source.brand as SaveProductInput["brand"],
    gender: source.gender as SaveProductInput["gender"],
    type: source.type as SaveProductInput["type"],
    style: source.style,
    tags: source.tags,
    isFeatured: false,
    status: "draft",
    variants: source.variants.map((variant) => ({
      color: variant.color,
      colorName: variant.colorName,
      basePrice: variant.basePrice,
      salePrice: variant.salePrice,
      discount: variant.discount,
      images: variant.images,
      stock: variant.stock,
      isFreeDelivery: variant.isFreeDelivery,
      isActive: variant.isActive,
    })),
  });
}

export async function setProductFeatured(id: string, isFeatured: boolean): Promise<void> {
  const result = await Product.findByIdAndUpdate(id, { $set: { isFeatured } });
  if (!result) throw notFound("Product");
}

export async function setProductStatus(id: string, status: string): Promise<void> {
  const result = await Product.findByIdAndUpdate(id, { $set: { status } });
  if (!result) throw notFound("Product");
}

export async function bulkUpdateProducts(
  ids: string[],
  action: Parameters<typeof applyBulkAction>[1],
): Promise<void> {
  const validIds = ids.filter((id) => /^[a-fA-F0-9]{24}$/.test(id));
  if (validIds.length === 0) throw badRequest("No valid product ids provided.");
  await applyBulkAction(validIds, action);
}

async function applyBulkAction(
  ids: string[],
  action:
    | { type: "publish" }
    | { type: "archive" }
    | { type: "delete" }
    | { type: "featured"; value: boolean }
    | { type: "discount"; percent: number },
): Promise<void> {
  if (action.type === "delete") {
    await Variant.deleteMany({ product: { $in: ids } });
    await Product.deleteMany({ _id: { $in: ids } });
    return;
  }
  if (action.type === "publish") {
    await Product.updateMany({ _id: { $in: ids } }, { $set: { status: "published" } });
    return;
  }
  if (action.type === "archive") {
    await Product.updateMany({ _id: { $in: ids } }, { $set: { status: "archived" } });
    return;
  }
  if (action.type === "featured") {
    await Product.updateMany({ _id: { $in: ids } }, { $set: { isFeatured: action.value } });
    return;
  }
  const variants = (await Variant.find({ product: { $in: ids } }).lean()) as AnyDoc[];
  for (const variant of variants) {
    const salePrice = Math.round(Number(variant.basePrice) * (1 - action.percent / 100));
    await Variant.updateOne(
      { _id: variant._id },
      {
        $set: {
          salePrice,
          discount: computeDiscount(Number(variant.basePrice), salePrice),
        },
      },
    );
  }
}

export { conflict };
