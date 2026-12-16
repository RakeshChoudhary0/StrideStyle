import * as React from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, Copy, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  createProductGroup,
  getCategories,
  getProductGroup,
  updateProductGroup,
} from "@/services/api";
import { GENERATED_ASSETS } from "@/mocks/assets";
import { slugify } from "@/lib/utils";
import type { ApparelSize, ProductStatus } from "@/types";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { ImageUploader } from "@/components/ui/ImageUploader";
import { Input, Label, Textarea } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { SafeImage } from "@/components/ui/SafeImage";
import { Select } from "@/components/ui/Select";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { Switch } from "@/components/ui/Switch";
import { ColorSwatch, PriceDisplay, StatusBadge } from "@/components/ui/Badge";

const ALL_SIZES: ApparelSize[] = ["S", "M", "L", "XL", "XXL"];

const variantSchema = z.object({
  _id: z.string().optional(),
  colorName: z.string().min(1, "Color name is required"),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Valid hex color required"),
  basePrice: z.coerce.number().min(199, "Base price must be at least ₹199"),
  discount: z.coerce.number().min(0, "Min 0%").max(85, "Max 85%"),
  images: z.array(z.string()).min(1, "Upload at least 1 image for this color"),
  sizes: z.array(
    z.object({
      size: z.string(),
      enabled: z.boolean(),
      stock: z.coerce.number().min(0, "Min 0"),
      // Stock this size had when the product was loaded; undefined for sizes
      // and variants that did not exist yet, so they never send it.
      loadedStock: z.number().optional(),
    })
  ),
});

const productFormSchema = z.object({
  name: z.string().min(3, "Product name must be at least 3 characters"),
  parentSlug: z.string().min(3, "Slug is required"),
  description: z
    .string()
    .min(15, "Description should be at least 15 characters")
    .max(600, "Max 600 characters"),
  categorySlug: z.string().min(1, "Category is required"),
  gender: z.enum(["mens", "womens", "unisex"]),
  type: z.enum(["Topwear", "Bottomwear"]),
  style: z.string().min(2, "Style is required"),
  status: z.enum(["published", "draft", "archived"]),
  isFeatured: z.boolean(),
  isFreeDelivery: z.boolean(),
  variants: z.array(variantSchema).min(1, "Add at least one color variant"),
});

type ProductFormValues = z.infer<typeof productFormSchema>;

function makeDefaultVariant(index = 0) {
  return {
    _id: `temp-${Date.now()}-${index}`,
    colorName: index === 0 ? "Pitch Black" : `Color ${index + 1}`,
    color: index === 0 ? "#18181B" : "#4F46E5",
    basePrice: 2499,
    discount: 15,
    images: [GENERATED_ASSETS.hoodie],
    sizes: ALL_SIZES.map((size) => ({
      size,
      enabled: size !== "XXL",
      stock: 12,
    })),
  };
}

export const ProductFormPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [activeVariantIdx, setActiveVariantIdx] = React.useState(0);
  const [previewVariantIdx, setPreviewVariantIdx] = React.useState(0);
  const [slugTouched, setSlugTouched] = React.useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = React.useState(false);

  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: getCategories,
  });

  const { data: existing, isLoading: loadingProduct } = useQuery({
    queryKey: ["product", id],
    queryFn: () => getProductGroup(id!),
    enabled: isEdit,
  });

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema) as never,
    defaultValues: {
      name: "",
      parentSlug: "",
      description: "",
      categorySlug: "hoodies",
      gender: "mens",
      type: "Topwear",
      style: "Oversized",
      status: "published",
      isFeatured: false,
      isFreeDelivery: true,
      variants: [makeDefaultVariant(0)],
    },
  });

  React.useEffect(() => {
    if (existing) {
      reset({
        name: existing.parent.name,
        parentSlug: existing.parent.parentSlug,
        description: existing.parent.description,
        categorySlug: existing.parent.categorySlug,
        gender: existing.parent.gender,
        type: existing.parent.type,
        style: existing.parent.style,
        status: existing.parent.status,
        isFeatured: existing.parent.isFeatured,
        isFreeDelivery: existing.variants[0]?.isFreeDelivery ?? true,
        variants: existing.variants.map((v) => ({
          _id: v._id,
          colorName: v.colorName,
          color: v.color,
          basePrice: v.basePrice,
          discount: v.discount,
          images: v.images,
          sizes: ALL_SIZES.map((sz) => {
            const match = v.stock.find((s) => s.size === sz);
            return {
              size: sz,
              enabled: Boolean(match),
              stock: match ? match.stock : 0,
              loadedStock: match ? match.stock : undefined,
            };
          }),
        })),
      });
      setSlugTouched(true);
    }
  }, [existing, reset]);

  const { fields, append, remove } = useFieldArray({
    control,
    name: "variants",
  });

  const watchedValues = watch();
  const nameValue = watchedValues.name;

  // Auto-generate slug while untouched on create
  React.useEffect(() => {
    if (!isEdit && !slugTouched && nameValue) {
      setValue("parentSlug", slugify(nameValue), { shouldValidate: false });
    }
  }, [nameValue, isEdit, slugTouched, setValue]);

  // Warn on browser unload when dirty
  React.useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  const saveMutation = useMutation({
    mutationFn: async ({
      values,
      overrideStatus,
    }: {
      values: ProductFormValues;
      overrideStatus?: ProductStatus;
    }) => {
      const payload = {
        name: values.name,
        description: values.description,
        parentSlug: values.parentSlug,
        categorySlug: values.categorySlug,
        gender: values.gender,
        type: values.type,
        style: values.style,
        isFeatured: values.isFeatured,
        status: overrideStatus ?? values.status,
        isFreeDelivery: values.isFreeDelivery,
        variants: values.variants.map((v) => {
          const enabledSizes = v.sizes.filter((s) => s.enabled);
          const isExistingVariant = Boolean(v._id && !v._id.startsWith("temp-"));
          // Only sizes that were already loaded carry a baseline; the server
          // uses it to apply an edit instead of overwriting newer stock.
          const loadedStock = isExistingVariant
            ? Object.fromEntries(
                enabledSizes
                  .filter((s) => s.loadedStock !== undefined)
                  .map((s) => [s.size, Number(s.loadedStock)])
              )
            : {};

          return {
            _id: v._id,
            color: v.color,
            colorName: v.colorName,
            basePrice: Number(v.basePrice),
            discount: Number(v.discount),
            images: v.images,
            stock: enabledSizes.map((s) => ({
              size: s.size,
              stock: Number(s.stock),
            })),
            ...(Object.keys(loadedStock).length > 0 ? { loadedStock } : {}),
          };
        }),
      };
      if (isEdit && id) {
        return updateProductGroup(id, payload);
      }
      return createProductGroup(payload);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      toast.success(
        variables.overrideStatus === "draft"
          ? "Saved as draft"
          : isEdit
            ? "Product updated"
            : "Product published"
      );
      navigate("/products");
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Failed to save product");
    },
  });

  const submitWithStatus = (overrideStatus?: ProductStatus) =>
    handleSubmit(
      (values) => saveMutation.mutate({ values, overrideStatus }),
      () => {
        toast.error("Please fix the highlighted validation errors before saving.");
      }
    );

  const safeActiveIdx = Math.min(activeVariantIdx, Math.max(0, fields.length - 1));
  const safePreviewIdx = Math.min(previewVariantIdx, Math.max(0, fields.length - 1));
  const activeVariant = watchedValues.variants?.[safeActiveIdx];
  const previewVariant = watchedValues.variants?.[safePreviewIdx];

  const totalVariantCount = watchedValues.variants?.length ?? 0;
  const totalStockCount = (watchedValues.variants ?? []).reduce(
    (sum, v) =>
      sum +
      (v.sizes ?? []).reduce(
        (sSum, s) => sSum + (s.enabled ? Number(s.stock) || 0 : 0),
        0
      ),
    0
  );

  const handleCancel = () => {
    if (isDirty) {
      setLeaveConfirmOpen(true);
    } else {
      navigate("/products");
    }
  };

  if (isEdit && loadingProduct) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="pb-24">
      <div className="mb-4">
        <button
          type="button"
          onClick={handleCancel}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Products
        </button>
      </div>

      <PageHeader
        title={isEdit ? `Edit ${existing?.parent.name ?? "Product"}` : "Add New Product"}
        description="Configure product details, color variants, INR pricing, and per-size inventory."
      />

      <form className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left Column (2/3) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Basic Information */}
          <Card>
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="prod-name" required>
                    Product Name
                  </Label>
                  <Input
                    id="prod-name"
                    placeholder="e.g. Heavyweight Oversized Hoodie"
                    error={errors.name?.message}
                    {...register("name")}
                  />
                </div>
                <div>
                  <Label htmlFor="prod-slug" required>
                    Parent Slug
                  </Label>
                  <Input
                    id="prod-slug"
                    placeholder="heavyweight-oversized-hoodie"
                    error={errors.parentSlug?.message}
                    {...register("parentSlug", {
                      onChange: () => setSlugTouched(true),
                    })}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <Label htmlFor="prod-desc" required className="mb-0">
                    Description
                  </Label>
                  <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                    {(watchedValues.description ?? "").length} / 600
                  </span>
                </div>
                <Textarea
                  id="prod-desc"
                  rows={4}
                  placeholder="Describe GSM weight, fit silhouette, fabric composition, and styling..."
                  error={errors.description?.message}
                  {...register("description")}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <Label htmlFor="prod-cat" required>
                    Category
                  </Label>
                  <Select
                    id="prod-cat"
                    error={errors.categorySlug?.message}
                    options={categories.map((c) => ({
                      value: c.slug,
                      label: c.name,
                    }))}
                    {...register("categorySlug")}
                  />
                </div>
                <div>
                  <Label htmlFor="prod-gender" required>
                    Gender
                  </Label>
                  <Select
                    id="prod-gender"
                    options={[
                      { value: "mens", label: "Mens" },
                      { value: "womens", label: "Womens" },
                      { value: "unisex", label: "Unisex" },
                    ]}
                    {...register("gender")}
                  />
                </div>
                <div>
                  <Label htmlFor="prod-type" required>
                    Apparel Type
                  </Label>
                  <Select
                    id="prod-type"
                    options={[
                      { value: "Topwear", label: "Topwear" },
                      { value: "Bottomwear", label: "Bottomwear" },
                    ]}
                    {...register("type")}
                  />
                </div>
                <div>
                  <Label htmlFor="prod-style" required>
                    Fit / Style
                  </Label>
                  <Input
                    id="prod-style"
                    placeholder="Oversized, Boxy..."
                    error={errors.style?.message}
                    {...register("style")}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Color Variants Section */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Color Variants, Pricing &amp; Inventory</CardTitle>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Each color variant maintains its own gallery, INR pricing, and S–XXL stock.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  append(makeDefaultVariant(fields.length));
                  setActiveVariantIdx(fields.length);
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Add Color Variant
              </Button>
            </CardHeader>

            <CardContent className="space-y-5">
              {/* Variant Tabs */}
              <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
                {fields.map((field, idx) => {
                  const v = watchedValues.variants?.[idx];
                  const active = idx === safeActiveIdx;
                  const hasErr = Boolean(errors.variants?.[idx]);
                  return (
                    <button
                      key={field.id}
                      type="button"
                      onClick={() => setActiveVariantIdx(idx)}
                      className={`inline-flex items-center gap-2 rounded-[8px] border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? "border-[#4F46E5] bg-indigo-50/70 text-[#4F46E5] dark:bg-indigo-950/40 dark:text-indigo-300"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                      } ${hasErr ? "border-red-500" : ""}`}
                    >
                      <ColorSwatch hex={v?.color || "#18181B"} size="sm" />
                      <span>{v?.colorName || `Variant ${idx + 1}`}</span>
                    </button>
                  );
                })}
              </div>

              {activeVariant && (
                <div key={fields[safeActiveIdx]?.id} className="space-y-6">
                  {/* Variant Header Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
                      <div>
                        <Label required>Color Name</Label>
                        <Input
                          placeholder="e.g. Pitch Black"
                          error={errors.variants?.[safeActiveIdx]?.colorName?.message}
                          {...register(`variants.${safeActiveIdx}.colorName`)}
                        />
                      </div>
                      <div>
                        <Label required>Color Hex</Label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            aria-label="Pick variant color"
                            value={activeVariant.color || "#18181B"}
                            onChange={(e) =>
                              setValue(
                                `variants.${safeActiveIdx}.color`,
                                e.target.value,
                                { shouldDirty: true, shouldValidate: true }
                              )
                            }
                            className="h-9 w-11 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 cursor-pointer shrink-0"
                          />
                          <Input
                            placeholder="#141416"
                            className="font-mono"
                            error={errors.variants?.[safeActiveIdx]?.color?.message}
                            {...register(`variants.${safeActiveIdx}.color`)}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          append({
                            ...activeVariant,
                            _id: `temp-${Date.now()}`,
                            colorName: `${activeVariant.colorName} Copy`,
                            images: [...activeVariant.images],
                            sizes: activeVariant.sizes.map((s) => ({ ...s })),
                          });
                          setActiveVariantIdx(fields.length);
                        }}
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Duplicate
                      </Button>
                      {fields.length > 1 && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                          onClick={() => {
                            remove(safeActiveIdx);
                            setActiveVariantIdx(Math.max(0, safeActiveIdx - 1));
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Variant Images */}
                  <div>
                    <Label required>Variant Images (Drag to reorder)</Label>
                    <Controller
                      control={control}
                      name={`variants.${safeActiveIdx}.images`}
                      render={({ field }) => (
                        <ImageUploader
                          images={field.value}
                          onChange={field.onChange}
                          error={errors.variants?.[safeActiveIdx]?.images?.message}
                        />
                      )}
                    />
                  </div>

                  {/* Variant Pricing */}
                  <div className="pt-4 border-t border-[var(--border-subtle)]">
                    <h4 className="text-xs font-semibold text-[var(--text-primary)] mb-3">
                      Pricing (INR ₹)
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <Label required>Base Price (₹)</Label>
                        <Input
                          type="number"
                          min={199}
                          className="tabular-nums"
                          error={errors.variants?.[safeActiveIdx]?.basePrice?.message}
                          {...register(`variants.${safeActiveIdx}.basePrice`)}
                        />
                      </div>
                      <div>
                        <Label>Discount (%)</Label>
                        <Input
                          type="number"
                          min={0}
                          max={85}
                          className="tabular-nums"
                          error={errors.variants?.[safeActiveIdx]?.discount?.message}
                          {...register(`variants.${safeActiveIdx}.discount`)}
                        />
                      </div>
                      <div>
                        <Label>Calculated Sale Price</Label>
                        <div className="flex h-9 items-center rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-muted)]/70 px-3 text-sm font-semibold tabular-nums">
                          ₹
                          {Math.round(
                            (Number(activeVariant.basePrice) || 0) *
                              (1 - (Number(activeVariant.discount) || 0) / 100)
                          ).toLocaleString("en-IN")}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Sizes & Stock Grid */}
                  <div className="pt-4 border-t border-[var(--border-subtle)]">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                        Sizes &amp; Stock Allocation
                      </h4>
                      <span className="text-xs text-[var(--text-muted)] tabular-nums">
                        Variant total:{" "}
                        <strong className="text-[var(--text-primary)]">
                          {(activeVariant.sizes ?? []).reduce(
                            (s, item) =>
                              s + (item.enabled ? Number(item.stock) || 0 : 0),
                            0
                          )}{" "}
                          units
                        </strong>
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                      {(activeVariant.sizes ?? []).map((sz, sIdx) => (
                        <div
                          key={sz.size}
                          className={`rounded-[10px] border p-3 transition-colors ${
                            sz.enabled
                              ? "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                              : "border-[var(--border-subtle)] bg-[var(--bg-muted)]/45 opacity-60"
                          }`}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-semibold">{sz.size}</span>
                            <Controller
                              control={control}
                              name={`variants.${safeActiveIdx}.sizes.${sIdx}.enabled`}
                              render={({ field }) => (
                                <Checkbox
                                  checked={field.value}
                                  onChange={field.onChange}
                                  ariaLabel={`Enable size ${sz.size}`}
                                />
                              )}
                            />
                          </div>
                          <Input
                            type="number"
                            min={0}
                            disabled={!sz.enabled}
                            className="h-8 text-xs tabular-nums"
                            aria-label={`Stock for size ${sz.size}`}
                            {...register(
                              `variants.${safeActiveIdx}.sizes.${sIdx}.stock`
                            )}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column (1/3) */}
        <div className="space-y-5">
          {/* Status Card */}
          <Card>
            <CardHeader>
              <CardTitle>Status</CardTitle>
            </CardHeader>
            <CardContent>
              <Label htmlFor="prod-status">Catalog Visibility</Label>
              <Select
                id="prod-status"
                options={[
                  { value: "published", label: "Published (Live on storefront)" },
                  { value: "draft", label: "Draft (Hidden from customers)" },
                  { value: "archived", label: "Archived" },
                ]}
                {...register("status")}
              />
            </CardContent>
          </Card>

          {/* Visibility Card */}
          <Card>
            <CardHeader>
              <CardTitle>Merchandising</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[var(--text-primary)]">
                    Featured Drop
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Pin to storefront homepage hero grid
                  </p>
                </div>
                <Controller
                  control={control}
                  name="isFeatured"
                  render={({ field }) => (
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      ariaLabel="Featured drop"
                    />
                  )}
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--border-subtle)]">
                <div>
                  <p className="text-xs font-medium text-[var(--text-primary)]">
                    Free Delivery
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Waive ₹99 shipping on this item
                  </p>
                </div>
                <Controller
                  control={control}
                  name="isFreeDelivery"
                  render={({ field }) => (
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      ariaLabel="Free delivery"
                    />
                  )}
                />
              </div>
            </CardContent>
          </Card>

          {/* Live Storefront Preview */}
          <Card>
            <CardHeader>
              <CardTitle>Storefront Card Preview</CardTitle>
              <StatusBadge status={watchedValues.status} />
            </CardHeader>
            <CardContent>
              <div className="rounded-[10px] border border-[var(--border-subtle)] overflow-hidden bg-[var(--bg-canvas)]">
                <div className="relative aspect-square bg-[var(--bg-muted)]">
                  <SafeImage
                    src={previewVariant?.images?.[0]}
                    alt={watchedValues.name || "Preview"}
                    className="h-full w-full"
                  />
                  {previewVariant && Number(previewVariant.discount) > 0 && (
                    <span className="absolute top-2.5 left-2.5 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white tabular-nums">
                      -{previewVariant.discount}%
                    </span>
                  )}
                </div>
                <div className="p-3.5 space-y-2">
                  <p className="text-[11px] text-[var(--text-muted)] capitalize">
                    {watchedValues.categorySlug} · {watchedValues.style || "Fit"}
                  </p>
                  <p className="text-sm font-semibold text-[var(--text-primary)] line-clamp-1">
                    {watchedValues.name || "Untitled Streetwear Drop"}
                  </p>
                  {previewVariant && (
                    <PriceDisplay
                      salePrice={Math.round(
                        (Number(previewVariant.basePrice) || 0) *
                          (1 - (Number(previewVariant.discount) || 0) / 100)
                      )}
                      basePrice={Number(previewVariant.basePrice) || 0}
                      discount={Number(previewVariant.discount) || 0}
                      className="text-xs"
                    />
                  )}
                  <div className="flex items-center gap-1.5 pt-1">
                    {(watchedValues.variants ?? []).map((v, idx) => (
                      <ColorSwatch
                        key={idx}
                        hex={v.color}
                        name={v.colorName}
                        active={idx === safePreviewIdx}
                        onClick={() => setPreviewVariantIdx(idx)}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Summary Card */}
          <Card>
            <CardHeader>
              <CardTitle>Inventory Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Color Variants</span>
                <span className="font-semibold tabular-nums">{totalVariantCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Total Units in Stock</span>
                <span className="font-semibold tabular-nums">{totalStockCount}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </form>

      {/* Sticky Bottom Action Bar */}
      <div className="fixed bottom-0 right-0 left-0 md:left-[68px] lg:left-[244px] z-20 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-sm px-4 sm:px-8 py-3">
        <div className="mx-auto max-w-[1360px] flex items-center justify-between gap-3">
          <div className="text-xs text-[var(--text-muted)]">
            {isDirty ? "You have unsaved changes." : "All changes synced."}
          </div>
          <div className="flex items-center gap-2.5">
            <Button variant="outline" onClick={handleCancel}>
              Cancel
            </Button>
            <Button
              variant="secondary"
              isLoading={saveMutation.isPending}
              onClick={submitWithStatus("draft")}
            >
              Save Draft
            </Button>
            <Button
              isLoading={saveMutation.isPending}
              onClick={submitWithStatus("published")}
            >
              {isEdit ? "Update & Publish" : "Publish Product"}
            </Button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={leaveConfirmOpen}
        onOpenChange={setLeaveConfirmOpen}
        title="Discard unsaved changes?"
        description="Your edits to this product have not been saved. Leaving now will discard them."
        confirmLabel="Discard Changes"
        onConfirm={() => navigate("/products")}
      />
    </div>
  );
};
