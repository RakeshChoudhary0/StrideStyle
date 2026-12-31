import type { SupabaseClient } from "@supabase/supabase-js";
import type { PaymentDTO, PaymentRow } from "./types.js";

export function mapPayment(row: PaymentRow): PaymentDTO {
  return {
    id: row.id,
    orderId: row.order_id,
    provider: row.provider,
    providerOrderId: row.provider_order_id,
    providerPaymentId: row.provider_payment_id,
    amount: Number(row.amount),
    currency: row.currency,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function createPayment(
  supabase: SupabaseClient,
  input: {
    orderId: string;
    provider: string;
    amount: number;
    status: string;
    providerOrderId?: string | null;
  },
): Promise<PaymentDTO> {
  const { data, error } = await supabase
    .from("payments")
    .insert({
      order_id: input.orderId,
      provider: input.provider,
      amount: input.amount,
      status: input.status,
      provider_order_id: input.providerOrderId ?? null,
    })
    .select("*")
    .single();
  if (error) throw new Error(`Failed to create payment: ${error.message}`);
  return mapPayment(data as PaymentRow);
}

export async function getPaymentByOrder(
  supabase: SupabaseClient,
  orderId: string,
): Promise<PaymentDTO | null> {
  const { data, error } = await supabase
    .from("payments")
    .select("*")
    .eq("order_id", orderId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Failed to load payment: ${error.message}`);
  return data ? mapPayment(data as PaymentRow) : null;
}

export async function updatePaymentForOrder(
  supabase: SupabaseClient,
  orderId: string,
  patch: Partial<{
    status: string;
    provider_payment_id: string;
    provider_order_id: string;
  }>,
): Promise<PaymentDTO | null> {
  const { data, error } = await supabase
    .from("payments")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("order_id", orderId)
    .select("*")
    .maybeSingle();
  if (error) throw new Error(`Failed to update payment: ${error.message}`);
  return data ? mapPayment(data as PaymentRow) : null;
}
