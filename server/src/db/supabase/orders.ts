import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  OrderDTO,
  OrderHistoryDTO,
  OrderHistoryRow,
  OrderItemDTO,
  OrderItemRow,
  OrderRow,
} from "./types.js";

export function mapOrder(row: OrderRow): OrderDTO {
  return {
    id: row.id,
    orderNumber: row.order_number,
    userId: row.user_id,
    totalAmount: Number(row.total_amount),
    subtotal: Number(row.subtotal),
    deliveryFee: Number(row.delivery_fee),
    discountAmount: Number(row.discount_amount),
    couponCode: row.coupon_code,
    orderStatus: row.order_status,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    shippingAddressId: row.shipping_address_id,
    billingAddressId: row.billing_address_id,
    shippingAddress: row.shipping_address ?? {},
    billingAddress: row.billing_address,
    trackingNumber: row.tracking_number ?? null,
    internalNotes: row.internal_notes ?? [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapOrderItem(row: OrderItemRow): OrderItemDTO {
  return {
    id: row.id,
    orderId: row.order_id,
    productId: row.product_id,
    variantId: row.variant_id,
    sku: row.sku,
    productName: row.product_name,
    variantName: row.variant_name,
    colorName: row.variant_name,
    size: row.size,
    image: row.image,
    quantity: row.quantity,
    price: Number(row.price),
    createdAt: row.created_at,
  };
}

export function mapHistory(row: OrderHistoryRow): OrderHistoryDTO {
  return {
    id: row.id,
    orderId: row.order_id,
    status: row.status,
    note: row.note,
    createdAt: row.created_at,
  };
}

export interface NewOrderInput {
  orderNumber: string;
  userId: string | null;
  subtotal: number;
  deliveryFee: number;
  discountAmount: number;
  totalAmount: number;
  couponCode: string | null;
  paymentMethod: string;
  paymentStatus: string;
  shippingAddress: Record<string, unknown>;
  billingAddress: Record<string, unknown> | null;
  shippingAddressId?: string | null;
  billingAddressId?: string | null;
}

export async function createOrder(
  supabase: SupabaseClient,
  input: NewOrderInput,
): Promise<OrderDTO> {
  const { data, error } = await supabase
    .from("orders")
    .insert({
      order_number: input.orderNumber,
      user_id: input.userId,
      subtotal: input.subtotal,
      delivery_fee: input.deliveryFee,
      discount_amount: input.discountAmount,
      total_amount: input.totalAmount,
      coupon_code: input.couponCode,
      payment_method: input.paymentMethod,
      payment_status: input.paymentStatus,
      shipping_address: input.shippingAddress,
      billing_address: input.billingAddress,
      shipping_address_id: input.shippingAddressId ?? null,
      billing_address_id: input.billingAddressId ?? null,
    })
    .select("*")
    .single();
  if (error) throw new Error(`Failed to create order: ${error.message}`);
  return mapOrder(data as OrderRow);
}

export async function insertOrderItems(
  supabase: SupabaseClient,
  orderId: string,
  items: Array<{
    productId: string;
    variantId: string;
    sku: string;
    productName: string;
    variantName: string;
    size: string;
    image: string;
    quantity: number;
    price: number;
  }>,
): Promise<void> {
  const { error } = await supabase.from("order_items").insert(
    items.map((item) => ({
      order_id: orderId,
      product_id: item.productId,
      variant_id: item.variantId,
      sku: item.sku,
      product_name: item.productName,
      variant_name: item.variantName,
      size: item.size,
      image: item.image,
      quantity: item.quantity,
      price: item.price,
    })),
  );
  if (error) throw new Error(`Failed to save order items: ${error.message}`);
}

export async function insertHistory(
  supabase: SupabaseClient,
  orderId: string,
  status: string,
  note: string,
): Promise<void> {
  const { error } = await supabase
    .from("order_status_history")
    .insert({ order_id: orderId, status, note });
  if (error) throw new Error(`Failed to save order history: ${error.message}`);
}

export async function listOrders(supabase: SupabaseClient): Promise<OrderDTO[]> {
  const { data, error } = await supabase
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Failed to load orders: ${error.message}`);
  return ((data ?? []) as OrderRow[]).map(mapOrder);
}

export async function listOrdersByUser(
  supabase: SupabaseClient,
  userId: string,
): Promise<OrderDTO[]> {
  const { data, error } = await supabase
    .from("orders")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Failed to load customer orders: ${error.message}`);
  return ((data ?? []) as OrderRow[]).map(mapOrder);
}

export async function getOrder(supabase: SupabaseClient, id: string): Promise<OrderDTO | null> {
  const { data, error } = await supabase.from("orders").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Failed to load order: ${error.message}`);
  return data ? mapOrder(data as OrderRow) : null;
}

export async function updateOrder(
  supabase: SupabaseClient,
  id: string,
  patch: Partial<{
    order_status: string;
    payment_status: string;
    tracking_number: string | null;
    internal_notes: string[];
  }>,
): Promise<OrderDTO | null> {
  const { data, error } = await supabase
    .from("orders")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .maybeSingle();
  if (error) throw new Error(`Failed to update order: ${error.message}`);
  return data ? mapOrder(data as OrderRow) : null;
}

export async function listOrderItems(supabase: SupabaseClient, orderId: string): Promise<OrderItemDTO[]> {
  const { data, error } = await supabase
    .from("order_items")
    .select("*")
    .eq("order_id", orderId)
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Failed to load order items: ${error.message}`);
  return ((data ?? []) as OrderItemRow[]).map(mapOrderItem);
}

export async function listAllOrderItems(supabase: SupabaseClient): Promise<OrderItemDTO[]> {
  const { data, error } = await supabase.from("order_items").select("*");
  if (error) throw new Error(`Failed to load order items: ${error.message}`);
  return ((data ?? []) as OrderItemRow[]).map(mapOrderItem);
}

export async function listHistory(supabase: SupabaseClient, orderId: string): Promise<OrderHistoryDTO[]> {
  const { data, error } = await supabase
    .from("order_status_history")
    .select("*")
    .eq("order_id", orderId)
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Failed to load order history: ${error.message}`);
  return ((data ?? []) as OrderHistoryRow[]).map(mapHistory);
}
