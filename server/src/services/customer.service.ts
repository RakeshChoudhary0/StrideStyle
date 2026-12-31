import type { SupabaseClient } from "@supabase/supabase-js";
import { Product } from "../models/mongo/Product.js";
import { Variant } from "../models/mongo/Variant.js";
import {
  listAddresses,
  listAllOrderItems,
  listFavorites,
  listOrders,
  listProfiles,
  getProfile,
  type UserDTO,
} from "../db/supabase/index.js";
import { notFound } from "../lib/errors.js";
import type { OrderSummaryDTO } from "./order.service.js";
import { serializeProductGroup, serializeVariant, type ProductGroupDTO, type VariantDTO } from "./serializers.js";

export interface CustomerSummaryDTO extends UserDTO {
  totalOrders: number;
  totalSpent: number;
  lastOrderDate: string | null;
  city: string;
}

export interface CustomerDetailDTO {
  customer: UserDTO;
  addresses: Awaited<ReturnType<typeof listAddresses>>;
  orders: OrderSummaryDTO[];
  favorites: Array<{
    favorite: { id: string; userId: string; productId: string; createdAt: string };
    parent: ProductGroupDTO;
    variant: VariantDTO;
  }>;
  stats: { totalOrders: number; lifetimeValue: number; avgOrderValue: number };
}

type AnyDoc = Record<string, any>;

export async function listCustomers(
  supabase: SupabaseClient,
  filters: { search?: string; verified?: string; spendRange?: string } = {},
): Promise<CustomerSummaryDTO[]> {
  const [profiles, orders, items] = await Promise.all([
    listProfiles(supabase),
    listOrders(supabase),
    listAllOrderItems(supabase),
  ]);

  const orderItemCount = new Map<string, number>();
  for (const item of items) orderItemCount.set(item.orderId, (orderItemCount.get(item.orderId) ?? 0) + 1);

  const addressesByUser = new Map<string, string>();
  for (const profile of profiles) {
    const addresses = await listAddresses(supabase, profile.id);
    const primary = addresses[0];
    if (primary) addressesByUser.set(profile.id, primary.city);
  }

  const summaries: CustomerSummaryDTO[] = profiles.map((profile) => {
    const userOrders = orders.filter((order) => order.userId === profile.id);
    const validOrders = userOrders.filter((order) => order.orderStatus !== "cancelled");
    const totalSpent = validOrders.reduce((sum, order) => sum + order.totalAmount, 0);
    const lastOrderDate = userOrders.length
      ? userOrders.reduce(
          (latest, order) => (order.createdAt > latest ? order.createdAt : latest),
          userOrders[0]!.createdAt,
        )
      : null;
    return {
      ...profile,
      totalOrders: userOrders.length,
      totalSpent,
      lastOrderDate,
      city: addressesByUser.get(profile.id) ?? "India",
    };
  });

  return summaries.filter((customer) => {
    if (filters.verified === "verified" && !customer.isVerified) return false;
    if (filters.verified === "unverified" && customer.isVerified) return false;
    if (filters.spendRange === "under_5k" && customer.totalSpent >= 5000) return false;
    if (filters.spendRange === "5k_15k" && (customer.totalSpent < 5000 || customer.totalSpent > 15000)) return false;
    if (filters.spendRange === "above_15k" && customer.totalSpent <= 15000) return false;
    if (filters.search) {
      const term = filters.search.toLowerCase();
      const haystack = `${customer.name} ${customer.email} ${customer.phone} ${customer.city}`.toLowerCase();
      if (!haystack.includes(term)) return false;
    }
    return true;
  });
}

export async function getCustomerDetail(
  supabase: SupabaseClient,
  id: string,
): Promise<CustomerDetailDTO> {
  const customer = await getProfile(supabase, id);
  if (!customer) throw notFound("Customer");

  const [addresses, orders, items, favorites] = await Promise.all([
    listAddresses(supabase, id),
    listOrders(supabase),
    listAllOrderItems(supabase),
    listFavorites(supabase, id),
  ]);

  const userOrders = orders.filter((order) => order.userId === id);
  const itemCount = new Map<string, number>();
  for (const item of items) itemCount.set(item.orderId, (itemCount.get(item.orderId) ?? 0) + 1);

  const orderSummaries: OrderSummaryDTO[] = userOrders.map((order) => ({
    ...order,
    customerName: customer.name,
    customerPhone: customer.phone,
    customerEmail: customer.email,
    itemsCount: itemCount.get(order.id) ?? 0,
  }));

  const validOrders = orderSummaries.filter((order) => order.orderStatus !== "cancelled");
  const lifetimeValue = validOrders.reduce((sum, order) => sum + order.totalAmount, 0);
  const avgOrderValue = validOrders.length ? Math.round(lifetimeValue / validOrders.length) : 0;

  const products = (await Product.find().lean()) as AnyDoc[];
  const variants = (await Variant.find().lean()) as AnyDoc[];
  const productMap = new Map(products.map((product) => [String(product._id), product]));

  const favoriteItems: CustomerDetailDTO["favorites"] = [];
  for (const favorite of favorites) {
    const product = productMap.get(favorite.productId);
    if (!product) continue;
    const productVariants = variants.filter((variant) => String(variant.product) === favorite.productId);
    if (productVariants.length === 0) continue;
    favoriteItems.push({
      favorite,
      parent: serializeProductGroup(product, productVariants),
      variant: serializeVariant(productVariants[0]!, product),
    });
  }

  return {
    customer,
    addresses,
    orders: orderSummaries,
    favorites: favoriteItems,
    stats: { totalOrders: orderSummaries.length, lifetimeValue, avgOrderValue },
  };
}
