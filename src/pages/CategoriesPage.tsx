import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Edit, FolderPlus, LayoutGrid, List, Trash2, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import {
  createCategory,
  deleteCategory,
  getCategories,
  updateCategory,
  type CategoryWithCount,
} from "@/services/api";
import { GENERATED_ASSETS } from "@/mocks/assets";
import { slugify } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Label, Textarea } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { SafeImage } from "@/components/ui/SafeImage";
import { Select } from "@/components/ui/Select";
import { Sheet } from "@/components/ui/Sheet";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/Badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/Table";

const categorySchema = z.object({
  name: z.string().min(2, "Category name is required"),
  slug: z.string().min(2, "Slug is required"),
  description: z.string().min(5, "Description is required"),
  image: z.string().min(1, "Category thumbnail is required"),
  status: z.enum(["active", "inactive"]),
});

type CategoryFormValues = z.infer<typeof categorySchema>;

export const CategoriesPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = React.useState<"grid" | "table">("grid");
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<CategoryWithCount | null>(null);
  const [deleteTarget, setDeleteTarget] =
    React.useState<CategoryWithCount | null>(null);
  const [slugTouched, setSlugTouched] = React.useState(false);

  const { data: categories = [], isLoading } = useQuery({
    queryKey: ["categories"],
    queryFn: getCategories,
  });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: "",
      slug: "",
      description: "",
      image: GENERATED_ASSETS.hoodie,
      status: "active",
    },
  });

  const nameWatch = watch("name");
  const imageWatch = watch("image");

  React.useEffect(() => {
    if (!editing && !slugTouched && nameWatch) {
      setValue("slug", slugify(nameWatch));
    }
  }, [nameWatch, editing, slugTouched, setValue]);

  const openCreate = () => {
    setEditing(null);
    setSlugTouched(false);
    reset({
      name: "",
      slug: "",
      description: "",
      image: GENERATED_ASSETS.hoodie,
      status: "active",
    });
    setSheetOpen(true);
  };

  const openEdit = (cat: CategoryWithCount) => {
    setEditing(cat);
    setSlugTouched(true);
    reset({
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      image: cat.image,
      status: cat.status,
    });
    setSheetOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: (values: CategoryFormValues) =>
      editing
        ? updateCategory(editing.id, values)
        : createCategory(values),
    onSuccess: () => {
      setSheetOpen(false);
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      toast.success(editing ? "Category updated" : "Category created");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteCategory,
    onSuccess: () => {
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      toast.success("Category removed");
    },
  });

  const handleImageFile = (file?: File) => {
    if (!file) return;
    setValue("image", URL.createObjectURL(file), { shouldValidate: true });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Categories"
        description="Organize your streetwear catalog into curated apparel categories."
        actions={
          <>
            <div className="inline-flex rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
              <button
                type="button"
                aria-label="Grid view"
                onClick={() => setViewMode("grid")}
                className={`rounded-[6px] p-1.5 cursor-pointer ${
                  viewMode === "grid"
                    ? "bg-[var(--bg-muted)] text-[var(--text-primary)]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Table view"
                onClick={() => setViewMode("table")}
                className={`rounded-[6px] p-1.5 cursor-pointer ${
                  viewMode === "table"
                    ? "bg-[var(--bg-muted)] text-[var(--text-primary)]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
            <Button size="sm" onClick={openCreate}>
              <FolderPlus className="h-4 w-4" />
              Add Category
            </Button>
          </>
        }
      />

      {isLoading ? (
        <TableSkeleton rows={6} cols={5} />
      ) : categories.length === 0 ? (
        <EmptyState
          title="No categories yet"
          description="Create apparel categories so shoppers can filter hoodies, tees, and cargos."
          actionLabel="Add Category"
          onAction={openCreate}
        />
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {categories.map((cat) => (
            <Card key={cat.id} className="overflow-hidden flex flex-col">
              <div className="relative h-40 bg-[var(--bg-muted)]">
                <SafeImage
                  src={cat.image}
                  alt={cat.name}
                  className="h-full w-full"
                />
                <div className="absolute top-2.5 right-2.5">
                  <StatusBadge status={cat.status} />
                </div>
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    {cat.name}
                  </h3>
                  <p className="text-[11px] font-mono text-[var(--text-muted)]">
                    /{cat.slug}
                  </p>
                  <p className="mt-1.5 text-xs text-[var(--text-secondary)] line-clamp-2">
                    {cat.description}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-[var(--border-subtle)]">
                  <span className="text-xs font-medium text-[var(--text-secondary)] tabular-nums">
                    {cat.productCount} product{cat.productCount === 1 ? "" : "s"}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEdit(cat)}
                      aria-label={`Edit ${cat.name}`}
                    >
                      <Edit className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                      onClick={() => setDeleteTarget(cat)}
                      aria-label={`Delete ${cat.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Category</TableHead>
                <TableHead>Slug</TableHead>
                <TableHead>Products</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {categories.map((cat) => (
                <TableRow key={cat.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <SafeImage
                        src={cat.image}
                        alt={cat.name}
                        className="h-10 w-10 rounded-[8px] shrink-0"
                      />
                      <div>
                        <p className="text-xs font-semibold">{cat.name}</p>
                        <p className="text-[11px] text-[var(--text-muted)] line-clamp-1 max-w-xs">
                          {cat.description}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-[var(--text-secondary)]">
                    /{cat.slug}
                  </TableCell>
                  <TableCell className="text-xs font-semibold tabular-nums">
                    {cat.productCount}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={cat.status} />
                  </TableCell>
                  <TableCell className="text-right space-x-1">
                    <Button variant="outline" size="sm" onClick={() => openEdit(cat)}>
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-600"
                      onClick={() => setDeleteTarget(cat)}
                    >
                      Delete
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* Side Sheet Add/Edit */}
      <Sheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title={editing ? `Edit ${editing.name}` : "Add Category"}
        description="Configure storefront category metadata and thumbnail."
      >
        <form
          onSubmit={handleSubmit((vals) => saveMutation.mutate(vals))}
          className="space-y-4"
        >
          <div>
            <Label htmlFor="cat-name" required>
              Category Name
            </Label>
            <Input
              id="cat-name"
              placeholder="e.g. Heavyweight Hoodies"
              error={errors.name?.message}
              {...register("name")}
            />
          </div>

          <div>
            <Label htmlFor="cat-slug" required>
              URL Slug
            </Label>
            <Input
              id="cat-slug"
              className="font-mono"
              placeholder="hoodies"
              error={errors.slug?.message}
              {...register("slug", { onChange: () => setSlugTouched(true) })}
            />
          </div>

          <div>
            <Label htmlFor="cat-desc" required>
              Description
            </Label>
            <Textarea
              id="cat-desc"
              rows={3}
              error={errors.description?.message}
              {...register("description")}
            />
          </div>

          <div>
            <Label required>Cover Image</Label>
            <div className="flex items-center gap-3">
              <SafeImage
                src={imageWatch}
                alt="Category thumbnail"
                className="h-16 w-16 rounded-[8px] shrink-0"
              />
              <label className="flex-1 flex items-center justify-center gap-2 rounded-[8px] border border-dashed border-[var(--border-subtle)] px-3 py-4 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] cursor-pointer">
                <UploadCloud className="h-4 w-4" />
                <span>Upload image</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleImageFile(e.target.files?.[0])}
                />
              </label>
            </div>
          </div>

          <div>
            <Label htmlFor="cat-status">Status</Label>
            <Select
              id="cat-status"
              options={[
                { value: "active", label: "Active" },
                { value: "inactive", label: "Inactive" },
              ]}
              {...register("status")}
            />
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-[var(--border-subtle)]">
            <Button variant="outline" onClick={() => setSheetOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saveMutation.isPending}>
              {editing ? "Save Changes" : "Create Category"}
            </Button>
          </div>
        </form>
      </Sheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`Delete "${deleteTarget?.name}"?`}
        description={
          deleteTarget && deleteTarget.productCount > 0
            ? `Warning: This category currently contains ${deleteTarget.productCount} product group(s). Deleting it will leave those products uncategorized until reassigned.`
            : "This category will be permanently removed."
        }
        confirmLabel="Delete Category"
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
      />
    </div>
  );
};
