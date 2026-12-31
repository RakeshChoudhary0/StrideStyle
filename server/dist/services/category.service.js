import { Category } from "../models/mongo/Category.js";
import { Product } from "../models/mongo/Product.js";
import { conflict, notFound } from "../lib/errors.js";
import { slugify } from "../validators/common.js";
import { serializeCategory } from "./serializers.js";
async function uniqueSlug(base, excludeId) {
    let candidate = slugify(base);
    if (!candidate)
        candidate = `category-${Date.now()}`;
    let suffix = 1;
    for (;;) {
        const query = { slug: candidate };
        if (excludeId)
            query._id = { $ne: excludeId };
        const clash = await Category.findOne(query).lean();
        if (!clash)
            return candidate;
        suffix += 1;
        candidate = `${slugify(base)}-${suffix}`;
    }
}
export async function listCategories() {
    const categories = (await Category.find().sort({ sortOrder: 1, name: 1 }).lean());
    const counts = await Product.aggregate([
        { $group: { _id: "$categorySlug", count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((entry) => [entry._id, entry.count]));
    return categories.map((category) => serializeCategory(category, countMap.get(category.slug) ?? 0));
}
export async function createCategory(input) {
    const slug = await uniqueSlug(input.slug || input.name);
    const doc = await Category.create({ ...input, slug });
    return serializeCategory(doc);
}
export async function updateCategory(id, input) {
    const existing = (await Category.findById(id).lean());
    if (!existing)
        throw notFound("Category");
    const slug = input.slug && input.slug !== existing.slug ? await uniqueSlug(input.slug, id) : existing.slug;
    const doc = (await Category.findByIdAndUpdate(id, { $set: { ...input, slug } }, { new: true }).lean());
    if (!doc)
        throw notFound("Category");
    const count = await Product.countDocuments({ categorySlug: doc.slug });
    return serializeCategory(doc, count);
}
export async function deleteCategory(id) {
    const category = (await Category.findById(id).lean());
    if (!category)
        throw notFound("Category");
    const inUse = await Product.countDocuments({ categorySlug: category.slug });
    if (inUse > 0) {
        throw conflict(`Cannot delete "${category.name}" while ${inUse} product(s) use it.`);
    }
    await Category.deleteOne({ _id: id });
}
