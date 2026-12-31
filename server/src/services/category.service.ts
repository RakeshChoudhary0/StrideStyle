import { Category } from "../models/mongo/Category.js";
import { Product } from "../models/mongo/Product.js";
import { conflict, notFound } from "../lib/errors.js";
import { slugify } from "../validators/common.js";
import type { CategoryCreateInput, CategoryUpdateInput } from "../validators/category.js";
import { serializeCategory, type CategoryDTO } from "./serializers.js";

type AnyDoc = Record<string, any>;

async function uniqueSlug(base: string, excludeId?: string): Promise<string> {
  let candidate = slugify(base);
  if (!candidate) candidate = `category-${Date.now()}`;
  let suffix = 1;
  for (;;) {
    const query: Record<string, unknown> = { slug: candidate };
    if (excludeId) query._id = { $ne: excludeId };
    const clash = await Category.findOne(query).lean();
    if (!clash) return candidate;
    suffix += 1;
    candidate = `${slugify(base)}-${suffix}`;
  }
}

export async function listCategories(): Promise<CategoryDTO[]> {
  const categories = (await Category.find().sort({ sortOrder: 1, name: 1 }).lean()) as AnyDoc[];
  const counts = await Product.aggregate<{ _id: string; count: number }>([
    { $group: { _id: "$categorySlug", count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((entry) => [entry._id, entry.count]));
  return categories.map((category) => serializeCategory(category, countMap.get(category.slug) ?? 0));
}

export async function createCategory(input: CategoryCreateInput): Promise<CategoryDTO> {
  const slug = await uniqueSlug(input.slug || input.name);
  const doc = await Category.create({ ...input, slug });
  return serializeCategory(doc);
}

export async function updateCategory(id: string, input: CategoryUpdateInput): Promise<CategoryDTO> {
  const existing = (await Category.findById(id).lean()) as AnyDoc | null;
  if (!existing) throw notFound("Category");
  const slug =
    input.slug && input.slug !== existing.slug ? await uniqueSlug(input.slug, id) : existing.slug;
  const doc = (await Category.findByIdAndUpdate(
    id,
    { $set: { ...input, slug } },
    { new: true },
  ).lean()) as AnyDoc | null;
  if (!doc) throw notFound("Category");
  const count = await Product.countDocuments({ categorySlug: doc.slug });
  return serializeCategory(doc, count);
}

export async function deleteCategory(id: string): Promise<void> {
  const category = (await Category.findById(id).lean()) as AnyDoc | null;
  if (!category) throw notFound("Category");
  const inUse = await Product.countDocuments({ categorySlug: category.slug });
  if (inUse > 0) {
    throw conflict(`Cannot delete "${category.name}" while ${inUse} product(s) use it.`);
  }
  await Category.deleteOne({ _id: id });
}
