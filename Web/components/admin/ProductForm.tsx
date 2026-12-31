"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { adminApi } from "@/lib/api";
import { slugify } from "@/lib/format";
import type { ApparelType, Brand, Category, GenderType, ProductGroup, ProductSavePayload, ProductStatus, StockEntry } from "@/types";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";

const ALL_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];

interface VariantForm {
  _id?: string;
  colorName: string;
  color: string;
  basePrice: number;
  discount: number;
  images: string[];
  stock: Record<string, number>;
  isFreeDelivery: boolean;
}

interface FormState {
  name: string;
  description: string;
  parentSlug: string;
  categorySlug: string;
  brand: Brand;
  gender: GenderType;
  type: ApparelType;
  style: string;
  tags: string;
  isFeatured: boolean;
  status: ProductStatus;
  variants: VariantForm[];
}

const EMPTY_VARIANT: VariantForm = {
  colorName: "",
  color: "#111111",
  basePrice: 999,
  discount: 0,
  images: [],
  stock: Object.fromEntries(ALL_SIZES.map((size) => [size, 0])),
  isFreeDelivery: false,
};

const INITIAL_FORM: FormState = {
  name: "",
  description: "",
  parentSlug: "",
  categorySlug: "",
  brand: "MunkAndMurphy",
  gender: "unisex",
  type: "Topwear",
  style: "",
  tags: "",
  isFeatured: false,
  status: "published",
  variants: [{ ...EMPTY_VARIANT, stock: { ...EMPTY_VARIANT.stock } }],
};

function fromGroup(group: ProductGroup): FormState {
  const sizes = Array.from(new Set([...ALL_SIZES, ...group.variants.flatMap((variant) => variant.stock.map((entry) => entry.size))]));
  return {
    name: group.name,
    description: group.description,
    parentSlug: group.parentSlug,
    categorySlug: group.categorySlug,
    brand: group.brand,
    gender: group.gender,
    type: group.type,
    style: group.style,
    tags: group.tags.join(", "),
    isFeatured: group.isFeatured,
    status: group.status,
    variants: group.variants.map((variant) => ({
      _id: variant._id,
      colorName: variant.colorName,
      color: variant.color,
      basePrice: variant.basePrice,
      discount: variant.discount,
      images: variant.images,
      stock: Object.fromEntries(sizes.map((size) => [size, variant.stock.find((entry) => entry.size === size)?.stock ?? 0])),
      isFreeDelivery: variant.isFreeDelivery,
    })),
  };
}

export default function ProductForm({ productId }: { productId?: string }) {
  const router = useRouter();
  const isEdit = Boolean(productId);
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [categoriesData, group] = await Promise.all([
        adminApi.getCategories(),
        productId ? adminApi.getProduct(productId) : Promise.resolve(null),
      ]);
      setCategories(categoriesData);
      if (group) setForm(fromGroup(group));
      else if (categoriesData[0]) setForm((prev) => ({ ...prev, categorySlug: prev.categorySlug || categoriesData[0].slug }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load product.");
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    void load();
  }, [load]);

  const sizes = useMemo(() => {
    const extra = form.variants.flatMap((variant) => Object.keys(variant.stock));
    return Array.from(new Set([...ALL_SIZES, ...extra]));
  }, [form.variants]);

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const setVariant = (index: number, patch: Partial<VariantForm>) =>
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.map((variant, i) => (i === index ? { ...variant, ...patch } : variant)),
    }));

  const setVariantStock = (index: number, size: string, value: number) =>
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.map((variant, i) =>
        i === index ? { ...variant, stock: { ...variant.stock, [size]: value } } : variant,
      ),
    }));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!form.categorySlug) {
      setError("Select a category.");
      return;
    }
    for (const [index, variant] of form.variants.entries()) {
      if (!variant.colorName.trim()) {
        setError(`Variant ${index + 1}: color name is required.`);
        return;
      }
      if (variant.images.length === 0) {
        setError(`Variant ${index + 1}: upload at least one image.`);
        return;
      }
      if (variant.basePrice < 1) {
        setError(`Variant ${index + 1}: enter a valid price.`);
        return;
      }
    }

    const payload: ProductSavePayload = {
      name: form.name.trim(),
      description: form.description.trim(),
      parentSlug: form.parentSlug.trim() || slugify(form.name),
      categorySlug: form.categorySlug,
      brand: form.brand,
      gender: form.gender,
      type: form.type,
      style: form.style.trim(),
      tags: form.tags.split(",").map((tag) => tag.trim()).filter(Boolean),
      isFeatured: form.isFeatured,
      status: form.status,
      variants: form.variants.map((variant) => {
        const stock: StockEntry[] = sizes
          .map((size) => ({ size, stock: Math.max(0, Math.floor(variant.stock[size] ?? 0)) }))
          .filter((entry, idx, arr) => arr.findIndex((item) => item.size === entry.size) === idx);
        return {
          _id: variant._id,
          color: variant.color,
          colorName: variant.colorName.trim(),
          basePrice: variant.basePrice,
          discount: variant.discount,
          images: variant.images,
          stock,
          isFreeDelivery: variant.isFreeDelivery,
        };
      }),
    };

    setSaving(true);
    try {
      if (productId) {
        await adminApi.updateProduct(productId, payload);
        toast.success("Product updated");
      } else {
        await adminApi.createProduct(payload);
        toast.success("Product created");
      }
      router.push("/admin/products");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save product.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <button type="button" onClick={() => router.push("/admin/products")} className="mb-2 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-950">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to products
          </button>
          <h1 className="text-2xl font-black tracking-tight text-zinc-950">{isEdit ? "Edit Product" : "New Product"}</h1>
          <p className="mt-1 text-xs text-zinc-500">Parent style details, color variants, stock and images.</p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => router.push("/admin/products")}>Cancel</Button>
          <Button type="submit" size="sm" isLoading={saving}>{isEdit ? "Save Changes" : "Create Product"}</Button>
        </div>
      </div>

      {error && <p className="border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</p>}

      <Card>
        <CardHeader><CardTitle>Product Details</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Input id="name" label="Product Name" required value={form.name} onChange={(e) => setField("name", e.target.value)} placeholder="Munk Heavyweight Boxy Tee" />
          <Input id="slug" label="URL Slug (optional)" value={form.parentSlug} onChange={(e) => setField("parentSlug", e.target.value)} placeholder={slugify(form.name) || "auto-generated"} />
          <div className="md:col-span-2">
            <Textarea id="description" label="Description" rows={3} value={form.description} onChange={(e) => setField("description", e.target.value)} placeholder="Fabric, fit and features..." />
          </div>
          <Select
            id="brand"
            label="Brand"
            value={form.brand}
            onChange={(e) => setField("brand", e.target.value as Brand)}
            options={[
              { value: "MunkAndMurphy", label: "Munk & Murphy (T-shirts)" },
              { value: "CheatXCode", label: "CheatXCode (Trousers & Trackpants)" },
            ]}
          />
          <Select
            id="category"
            label="Category"
            value={form.categorySlug}
            onChange={(e) => setField("categorySlug", e.target.value)}
            options={[{ value: "", label: "Select category" }, ...categories.map((category) => ({ value: category.slug, label: category.name }))]}
          />
          <Select
            id="gender"
            label="Gender"
            value={form.gender}
            onChange={(e) => setField("gender", e.target.value as GenderType)}
            options={[
              { value: "mens", label: "Mens" },
              { value: "womens", label: "Womens" },
              { value: "unisex", label: "Unisex" },
            ]}
          />
          <Select
            id="type"
            label="Type"
            value={form.type}
            onChange={(e) => setField("type", e.target.value as ApparelType)}
            options={[
              { value: "Topwear", label: "Topwear" },
              { value: "Bottomwear", label: "Bottomwear" },
              { value: "Footwear", label: "Footwear" },
              { value: "Accessories", label: "Accessories" },
            ]}
          />
          <Input id="style" label="Style / Fit" value={form.style} onChange={(e) => setField("style", e.target.value)} placeholder="Oversized, Boxy Fit, Tapered..." />
          <Input id="tags" label="Tags (comma separated)" value={form.tags} onChange={(e) => setField("tags", e.target.value)} placeholder="heavyweight, boxy, tee" />
          <Select
            id="status"
            label="Status"
            value={form.status}
            onChange={(e) => setField("status", e.target.value as ProductStatus)}
            options={[
              { value: "published", label: "Published" },
              { value: "draft", label: "Draft" },
              { value: "archived", label: "Archived" },
            ]}
          />
          <div className="flex items-end">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-zinc-700">
              <input type="checkbox" checked={form.isFeatured} onChange={(e) => setField("isFeatured", e.target.checked)} className="accent-zinc-950" />
              Feature this product on the storefront
            </label>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-black uppercase tracking-wider text-zinc-950">Color Variants ({form.variants.length})</h2>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setForm((prev) => ({ ...prev, variants: [...prev.variants, { ...EMPTY_VARIANT, stock: { ...EMPTY_VARIANT.stock } }] }))}
          >
            <Plus className="h-3.5 w-3.5" /> Add Variant
          </Button>
        </div>

        {form.variants.map((variant, index) => {
          const salePrice = Math.round(variant.basePrice * (1 - variant.discount / 100));
          return (
            <Card key={variant._id ?? `new-${index}`}>
              <CardHeader>
                <CardTitle>Variant {index + 1}{variant.colorName ? ` · ${variant.colorName}` : ""}</CardTitle>
                {form.variants.length > 1 && (
                  <button
                    type="button"
                    aria-label="Remove variant"
                    onClick={() => setForm((prev) => ({ ...prev, variants: prev.variants.filter((_, i) => i !== index) }))}
                    className="cursor-pointer rounded p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Input id={`colorName-${index}`} label="Color Name" required value={variant.colorName} onChange={(e) => setVariant(index, { colorName: e.target.value })} placeholder="Pitch Black" />
                  <div className="space-y-1.5">
                    <label htmlFor={`color-${index}`} className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500">Color Swatch</label>
                    <div className="flex gap-2">
                      <input id={`color-${index}`} type="color" value={variant.color} onChange={(e) => setVariant(index, { color: e.target.value })} className="h-10 w-12 cursor-pointer border border-zinc-300 bg-white p-1" />
                      <input value={variant.color} onChange={(e) => setVariant(index, { color: e.target.value })} className="w-full border border-zinc-300 px-3 py-2.5 text-sm uppercase focus:border-zinc-950 focus:outline-none" />
                    </div>
                  </div>
                  <Input id={`price-${index}`} type="number" min={1} label="Base Price (₹)" required value={variant.basePrice} onChange={(e) => setVariant(index, { basePrice: Number(e.target.value) })} />
                  <Input id={`discount-${index}`} type="number" min={0} max={90} label="Discount (%)" value={variant.discount} onChange={(e) => setVariant(index, { discount: Number(e.target.value) })} />
                </div>
                <p className="text-xs text-zinc-500">Selling price: <span className="font-bold text-zinc-950">₹{salePrice.toLocaleString("en-IN")}</span></p>

                <div>
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Stock by Size</p>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                    {sizes.map((size) => (
                      <div key={size} className="space-y-1">
                        <label htmlFor={`stock-${index}-${size}`} className="block text-center text-[11px] font-bold text-zinc-600">{size}</label>
                        <input
                          id={`stock-${index}-${size}`}
                          type="number"
                          min={0}
                          value={variant.stock[size] ?? 0}
                          onChange={(e) => setVariantStock(index, size, Math.max(0, Number(e.target.value) || 0))}
                          className="w-full border border-zinc-300 px-2 py-2 text-center text-sm focus:border-zinc-950 focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-zinc-700">
                  <input type="checkbox" checked={variant.isFreeDelivery} onChange={(e) => setVariant(index, { isFreeDelivery: e.target.checked })} className="accent-zinc-950" />
                  Free delivery for this color
                </label>

                <div>
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Images</p>
                  <ImageUploader
                    images={variant.images}
                    onChange={(images) => setVariant(index, { images })}
                    maxFiles={5}
                    folder="products"
                  />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="flex justify-end gap-2 pb-6">
        <Button type="button" variant="outline" onClick={() => router.push("/admin/products")}>Cancel</Button>
        <Button type="submit" isLoading={saving}>{isEdit ? "Save Changes" : "Create Product"}</Button>
      </div>
    </form>
  );
}
