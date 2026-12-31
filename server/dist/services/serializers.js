export function computeDiscount(basePrice, salePrice) {
    if (basePrice <= 0 || salePrice >= basePrice)
        return 0;
    return Math.round(((basePrice - salePrice) / basePrice) * 100);
}
export function serializeVariant(variant, product) {
    const v = variant;
    const p = product;
    const stock = (v.stock ?? []).map((entry) => ({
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
export function serializeProductGroup(product, variants) {
    const p = product;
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
export function serializeStoreProduct(product, variant, siblings) {
    const p = product;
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
export function serializeCategory(category, productCount = 0) {
    const c = category;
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
export function serializeCoupon(coupon) {
    const c = coupon;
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
function toIso(value) {
    if (value instanceof Date)
        return value.toISOString();
    if (typeof value === "string")
        return value;
    return new Date(0).toISOString();
}
