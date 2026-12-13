import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Edit, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  createCoupon,
  deleteCoupon,
  getCoupons,
  updateCoupon,
} from "@/services/api";
import { formatDateShort, formatINR } from "@/lib/utils";
import type { Coupon } from "@/types";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Label } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Select } from "@/components/ui/Select";
import { Sheet } from "@/components/ui/Sheet";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { Switch } from "@/components/ui/Switch";
import { Badge } from "@/components/ui/Badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/Table";

const couponSchema = z.object({
  code: z.string().min(3, "Code must be at least 3 characters").max(20),
  description: z.string().min(5, "Description is required"),
  type: z.enum(["percent", "flat"]),
  value: z.coerce.number().min(1, "Value must be greater than 0"),
  minOrderAmount: z.coerce.number().min(0, "Min order cannot be negative"),
  maxDiscountAmount: z.coerce.number().min(0).nullable(),
  usageLimit: z.coerce.number().min(1, "Usage limit must be at least 1"),
  validFrom: z.string().min(1, "Start date is required"),
  validUntil: z.string().min(1, "End date is required"),
  isActive: z.boolean(),
});

type CouponFormValues = z.infer<typeof couponSchema>;

export const CouponsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Coupon | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<Coupon | null>(null);

  const { data: coupons = [], isLoading } = useQuery({
    queryKey: ["coupons"],
    queryFn: getCoupons,
  });

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<CouponFormValues>({
    resolver: zodResolver(couponSchema) as never,
    defaultValues: {
      code: "",
      description: "",
      type: "percent",
      value: 15,
      minOrderAmount: 1999,
      maxDiscountAmount: 500,
      usageLimit: 250,
      validFrom: "2026-12-10",
      validUntil: "2027-03-31",
      isActive: true,
    },
  });

  const typeWatch = watch("type");

  const openCreate = () => {
    setEditing(null);
    reset({
      code: "",
      description: "",
      type: "percent",
      value: 15,
      minOrderAmount: 1999,
      maxDiscountAmount: 500,
      usageLimit: 250,
      validFrom: "2026-12-10",
      validUntil: "2027-03-31",
      isActive: true,
    });
    setSheetOpen(true);
  };

  const openEdit = (c: Coupon) => {
    setEditing(c);
    reset({
      code: c.code,
      description: c.description,
      type: c.type,
      value: c.value,
      minOrderAmount: c.minOrderAmount,
      maxDiscountAmount: c.maxDiscountAmount ?? 0,
      usageLimit: c.usageLimit,
      validFrom: new Date(c.validFrom).toISOString().slice(0, 10),
      validUntil: new Date(c.validUntil).toISOString().slice(0, 10),
      isActive: c.isActive,
    });
    setSheetOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: (vals: CouponFormValues) => {
      const payload = {
        code: vals.code.toUpperCase().trim(),
        description: vals.description,
        type: vals.type,
        value: Number(vals.value),
        minOrderAmount: Number(vals.minOrderAmount),
        maxDiscountAmount:
          vals.type === "percent" ? Number(vals.maxDiscountAmount) || null : Number(vals.value),
        usageLimit: Number(vals.usageLimit),
        validFrom: new Date(vals.validFrom),
        validUntil: new Date(vals.validUntil),
        isActive: vals.isActive,
      };
      return editing ? updateCoupon(editing.id, payload) : createCoupon(payload);
    },
    onSuccess: () => {
      setSheetOpen(false);
      queryClient.invalidateQueries({ queryKey: ["coupons"] });
      toast.success(editing ? "Coupon updated" : "Coupon created");
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      updateCoupon(id, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["coupons"] });
      toast.success("Coupon status updated");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteCoupon,
    onSuccess: () => {
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: ["coupons"] });
      toast.success("Coupon deleted");
    },
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Coupons & Promotions"
        description="Manage checkout promo codes, minimum order thresholds, and usage caps."
        actions={
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Create Coupon
          </Button>
        }
      />

      {isLoading ? (
        <TableSkeleton rows={6} cols={7} />
      ) : coupons.length === 0 ? (
        <EmptyState
          title="No coupons configured"
          description="Create your first promotional code for seasonal streetwear drops."
          actionLabel="Create Coupon"
          onAction={openCreate}
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Code</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Discount</TableHead>
                <TableHead>Min Order</TableHead>
                <TableHead>Usage</TableHead>
                <TableHead>Validity</TableHead>
                <TableHead>Active</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {coupons.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <div>
                      <span className="font-mono text-xs font-bold tracking-wide text-[#4F46E5] dark:text-indigo-400">
                        {c.code}
                      </span>
                      <p className="text-[11px] text-[var(--text-muted)] line-clamp-1 max-w-[220px]">
                        {c.description}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge tone={c.type === "percent" ? "indigo" : "info"}>
                      {c.type === "percent" ? "Percentage" : "Flat ₹"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs font-semibold tabular-nums">
                    {c.type === "percent" ? `${c.value}%` : formatINR(c.value)}
                  </TableCell>
                  <TableCell className="text-xs tabular-nums">
                    {formatINR(c.minOrderAmount)}
                  </TableCell>
                  <TableCell className="text-xs tabular-nums">
                    <span className="font-semibold">{c.usageCount}</span>
                    <span className="text-[var(--text-muted)]"> / {c.usageLimit}</span>
                  </TableCell>
                  <TableCell className="text-xs text-[var(--text-secondary)] tabular-nums whitespace-nowrap">
                    {formatDateShort(c.validFrom)} – {formatDateShort(c.validUntil)}
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={c.isActive}
                      ariaLabel={`Toggle coupon ${c.code}`}
                      onCheckedChange={(val) =>
                        toggleMutation.mutate({ id: c.id, isActive: val })
                      }
                    />
                  </TableCell>
                  <TableCell className="text-right space-x-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEdit(c)}
                      aria-label={`Edit ${c.code}`}
                    >
                      <Edit className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-600"
                      onClick={() => setDeleteTarget(c)}
                      aria-label={`Delete ${c.code}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <Sheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title={editing ? `Edit ${editing.code}` : "Create Coupon"}
        description="Set discount rules and redemption limits."
      >
        <form
          onSubmit={handleSubmit((vals) => saveMutation.mutate(vals))}
          className="space-y-4"
        >
          <div>
            <Label htmlFor="coup-code" required>
              Promo Code
            </Label>
            <Input
              id="coup-code"
              className="font-mono uppercase"
              placeholder="STRIDE20"
              error={errors.code?.message}
              {...register("code")}
            />
          </div>

          <div>
            <Label htmlFor="coup-desc" required>
              Description
            </Label>
            <Input
              id="coup-desc"
              placeholder="20% off winter hoodies above ₹2,499"
              error={errors.description?.message}
              {...register("description")}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="coup-type">Discount Type</Label>
              <Select
                id="coup-type"
                options={[
                  { value: "percent", label: "Percentage (%)" },
                  { value: "flat", label: "Flat Amount (₹)" },
                ]}
                {...register("type")}
              />
            </div>
            <div>
              <Label htmlFor="coup-val" required>
                {typeWatch === "percent" ? "Percent (%)" : "Amount (₹)"}
              </Label>
              <Input
                id="coup-val"
                type="number"
                min={1}
                error={errors.value?.message}
                {...register("value")}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="coup-min">Min Order (₹)</Label>
              <Input
                id="coup-min"
                type="number"
                min={0}
                error={errors.minOrderAmount?.message}
                {...register("minOrderAmount")}
              />
            </div>
            <div>
              <Label htmlFor="coup-limit" required>
                Usage Limit
              </Label>
              <Input
                id="coup-limit"
                type="number"
                min={1}
                error={errors.usageLimit?.message}
                {...register("usageLimit")}
              />
            </div>
          </div>

          {typeWatch === "percent" && (
            <div>
              <Label htmlFor="coup-max">Max Discount Cap (₹)</Label>
              <Input
                id="coup-max"
                type="number"
                min={0}
                {...register("maxDiscountAmount")}
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="coup-from" required>
                Valid From
              </Label>
              <Input
                id="coup-from"
                type="date"
                error={errors.validFrom?.message}
                {...register("validFrom")}
              />
            </div>
            <div>
              <Label htmlFor="coup-until" required>
                Valid Until
              </Label>
              <Input
                id="coup-until"
                type="date"
                error={errors.validUntil?.message}
                {...register("validUntil")}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-[var(--border-subtle)]">
            <Button variant="outline" onClick={() => setSheetOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saveMutation.isPending}>
              {editing ? "Save Changes" : "Create Coupon"}
            </Button>
          </div>
        </form>
      </Sheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`Delete coupon "${deleteTarget?.code}"?`}
        description="Customers will no longer be able to apply this code at checkout."
        confirmLabel="Delete Coupon"
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
      />
    </div>
  );
};
