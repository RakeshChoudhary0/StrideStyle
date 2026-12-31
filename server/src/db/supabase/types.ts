export interface ProfileRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  password_hash: string | null;
  auth_provider: string;
  google_sub: string | null;
  is_verified: boolean;
  created_at: string;
  updated_at: string;
}

export interface AddressRow {
  id: string;
  user_id: string;
  full_name: string;
  address_line1: string;
  address_line2: string | null;
  city: string;
  state: string;
  pincode: string;
  country: string;
  phone: string;
  type: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface OrderRow {
  id: string;
  order_number: string;
  user_id: string | null;
  subtotal: number | string;
  delivery_fee: number | string;
  discount_amount: number | string;
  total_amount: number | string;
  coupon_code: string | null;
  order_status: string;
  payment_method: string;
  payment_status: string;
  shipping_address: Record<string, unknown>;
  billing_address: Record<string, unknown> | null;
  shipping_address_id: string | null;
  billing_address_id: string | null;
  tracking_number: string | null;
  internal_notes: string[] | null;
  created_at: string;
  updated_at: string;
}

export interface OrderItemRow {
  id: string;
  order_id: string;
  product_id: string;
  variant_id: string;
  sku: string;
  product_name: string;
  variant_name: string;
  size: string;
  image: string;
  quantity: number;
  price: number | string;
  created_at: string;
}

export interface OrderHistoryRow {
  id: string;
  order_id: string;
  status: string;
  note: string;
  created_at: string;
}

export interface PaymentRow {
  id: string;
  order_id: string;
  provider: string;
  provider_order_id: string | null;
  provider_payment_id: string | null;
  amount: number | string;
  currency: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface SettingsRow {
  id: number;
  store_name: string;
  store_tagline: string;
  logo_url: string;
  contact_email: string;
  contact_phone: string;
  gst_number: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  free_delivery_threshold: number | string;
  flat_shipping_fee: number | string;
  estimated_delivery_days: string;
  enable_cod: boolean;
  enable_upi: boolean;
  enable_card: boolean;
  enable_netbanking: boolean;
  low_stock_threshold: number;
  email_on_new_order: boolean;
  email_on_low_stock: boolean;
  daily_summary_email: boolean;
  updated_at: string;
}

export interface FavoriteRow {
  id: string;
  user_id: string;
  product_id: string;
  created_at: string;
}

export interface UserDTO {
  id: string;
  name: string;
  email: string;
  phone: string;
  isVerified: boolean;
  verifiedTime: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AddressDTO {
  id: string;
  userId: string;
  fullName: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  pincode: string;
  country: string;
  phone: string;
  type: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OrderDTO {
  id: string;
  orderNumber: string;
  userId: string | null;
  totalAmount: number;
  subtotal: number;
  deliveryFee: number;
  discountAmount: number;
  couponCode: string | null;
  orderStatus: string;
  paymentMethod: string;
  paymentStatus: string;
  shippingAddressId: string | null;
  billingAddressId: string | null;
  shippingAddress: AddressDTO | Record<string, unknown>;
  billingAddress: AddressDTO | Record<string, unknown> | null;
  trackingNumber: string | null;
  internalNotes: string[];
  createdAt: string;
  updatedAt: string;
}

export interface OrderItemDTO {
  id: string;
  orderId: string;
  productId: string;
  variantId: string;
  sku: string;
  productName: string;
  variantName: string;
  colorName: string;
  size: string;
  image: string;
  quantity: number;
  price: number;
  createdAt: string;
}

export interface OrderHistoryDTO {
  id: string;
  orderId: string;
  status: string;
  note: string;
  createdAt: string;
}

export interface PaymentDTO {
  id: string;
  orderId: string;
  provider: string;
  providerOrderId: string | null;
  providerPaymentId: string | null;
  amount: number;
  currency: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoreSettingsDTO {
  storeName: string;
  storeTagline: string;
  logoUrl: string;
  contactEmail: string;
  contactPhone: string;
  gstNumber: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  freeDeliveryThreshold: number;
  flatShippingFee: number;
  estimatedDeliveryDays: string;
  enableCOD: boolean;
  enableUPI: boolean;
  enableCard: boolean;
  enableNetBanking: boolean;
  lowStockThreshold: number;
  emailOnNewOrder: boolean;
  emailOnLowStock: boolean;
  dailySummaryEmail: boolean;
}

export const DEFAULT_SETTINGS: StoreSettingsDTO = {
  storeName: "Stride Style",
  storeTagline: "Heavyweight streetwear, built to live in.",
  logoUrl: "",
  contactEmail: "support@stridestyle.in",
  contactPhone: "+91 98000 00000",
  gstNumber: "",
  address: "",
  city: "Mumbai",
  state: "Maharashtra",
  pincode: "",
  freeDeliveryThreshold: 1499,
  flatShippingFee: 99,
  estimatedDeliveryDays: "3-5 days",
  enableCOD: true,
  enableUPI: true,
  enableCard: true,
  enableNetBanking: true,
  lowStockThreshold: 5,
  emailOnNewOrder: true,
  emailOnLowStock: true,
  dailySummaryEmail: false,
};
