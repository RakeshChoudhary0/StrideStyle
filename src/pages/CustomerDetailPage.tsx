import * as React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Heart, Mail, MapPin, Phone, ShoppingBag } from "lucide-react";
import { getCustomer } from "@/services/api";
import { formatDateShort, formatINR } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { SafeImage } from "@/components/ui/SafeImage";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { PriceDisplay, StatusBadge } from "@/components/ui/Badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/Table";

export const CustomerDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data, isLoading, isError } = useQuery({
    queryKey: ["customer", id],
    queryFn: () => getCustomer(id!),
    enabled: Boolean(id),
  });

  if (isLoading) return <DashboardSkeleton />;

  if (isError || !data) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm font-medium">Customer not found.</p>
        <Button size="sm" className="mt-3" onClick={() => navigate("/customers")}>
          Back to Customers
        </Button>
      </Card>
    );
  }

  const { customer, addresses, orders, favorites, stats } = data;
  const initials = customer.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="space-y-6">
      <div>
        <button
          type="button"
          onClick={() => navigate("/customers")}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Customers
        </button>
      </div>

      {/* Top Profile + Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="p-5 flex items-start gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#4F46E5] text-white font-semibold text-base shrink-0">
            {initials}
          </div>
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display text-lg font-semibold tracking-tight">
                {customer.name}
              </h1>
              <StatusBadge
                status={customer.isVerified ? "verified" : "unverified"}
              />
            </div>
            <p className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <Mail className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              {customer.email}
            </p>
            <p className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] tabular-nums">
              <Phone className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              {customer.phone}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] pt-1 tabular-nums">
              Member since {formatDateShort(customer.createdAt)}
            </p>
          </div>
        </Card>

        <Card className="lg:col-span-2 p-5 grid grid-cols-3 gap-4 items-center">
          <div>
            <p className="text-xs text-[var(--text-muted)]">Total Orders</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {stats.totalOrders}
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--text-muted)]">Lifetime Value</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {formatINR(stats.lifetimeValue)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--text-muted)]">Avg. Order Value</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {formatINR(stats.avgOrderValue)}
            </p>
          </div>
        </Card>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Order History */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-[var(--text-muted)]" />
              <CardTitle>Order History ({orders.length})</CardTitle>
            </div>
          </CardHeader>
          {orders.length === 0 ? (
            <CardContent className="text-xs text-[var(--text-muted)]">
              No orders placed yet.
            </CardContent>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Order</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((o) => (
                  <TableRow
                    key={o.id}
                    className="cursor-pointer"
                    onClick={() => navigate(`/orders/${o.id}`)}
                  >
                    <TableCell className="font-mono text-xs font-semibold">
                      #{o.id}
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-secondary)] tabular-nums">
                      {formatDateShort(o.createdAt)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={o.paymentStatus} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={o.orderStatus} />
                    </TableCell>
                    <TableCell className="text-right font-semibold text-xs tabular-nums">
                      {formatINR(o.totalAmount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>

        {/* Right Column: Saved Addresses + Favorites */}
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[var(--text-muted)]" />
                <CardTitle>Saved Addresses ({addresses.length})</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {addresses.map((addr) => (
                <div
                  key={addr.id}
                  className="rounded-[10px] border border-[var(--border-subtle)] p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold capitalize">
                      {addr.type} Address
                    </span>
                    {addr.isDefault && (
                      <span className="text-[10px] font-semibold text-[#4F46E5]">
                        Default
                      </span>
                    )}
                  </div>
                  <p className="text-[var(--text-secondary)]">{addr.addressLine1}</p>
                  {addr.addressLine2 && (
                    <p className="text-[var(--text-secondary)]">{addr.addressLine2}</p>
                  )}
                  <p className="text-[var(--text-secondary)]">
                    {addr.city}, {addr.state} –{" "}
                    <span className="font-mono">{addr.pincode}</span>
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Heart className="h-4 w-4 text-[var(--text-muted)]" />
                <CardTitle>Favorites ({favorites.length})</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="p-0 divide-y divide-[var(--border-subtle)]">
              {favorites.length === 0 ? (
                <p className="p-5 text-xs text-[var(--text-muted)]">
                  No wishlisted items yet.
                </p>
              ) : (
                favorites.map(({ favorite, parent, variant }) => (
                  <Link
                    key={favorite.id}
                    to={`/products/${parent._id}/edit`}
                    className="flex items-center gap-3 px-5 py-3 hover:bg-[var(--bg-muted)]/60 transition-colors"
                  >
                    <SafeImage
                      src={variant.images[0]}
                      alt={parent.name}
                      className="h-10 w-10 rounded-[8px] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold truncate">{parent.name}</p>
                      <PriceDisplay
                        salePrice={variant.salePrice}
                        basePrice={variant.basePrice}
                        compact
                        className="text-[11px]"
                      />
                    </div>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
