import { apiRequest, readCustomerToken } from "./client";
import type {
  Address,
  AddressInput,
  Brand,
  BrandExperience,
  Category,
  CustomerSession,
  Order,
  OrderDetailData,
  OrderItem,
  PublicSettings,
  QuoteResult,
  StoreProduct,
  StoreProductDetail,
} from "@/types";

export interface OtpRequestResponse {
  sent: boolean;
  expiresInSeconds: number;
  resendAfterSeconds: number;
  /** Present only when email delivery is not configured in development. */
  devCode?: string;
}

export interface SignupResponse {
  user: CustomerSession["user"];
  session: CustomerSession | null;
  requiresVerification: boolean;
  otp: OtpRequestResponse | null;
  otpError: string | null;
}

export interface StoreProductsQuery {
  brand?: Brand;
  category?: string;
  gender?: string;
  type?: string;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: "featured" | "price-asc" | "price-desc" | "newest";
  featured?: "true" | "false";
  limit?: number;
}

export const storeApi = {
  getProducts: (query: StoreProductsQuery = {}) =>
    apiRequest<StoreProduct[]>("/store/products", { query: { ...query } }),

  getProduct: (slug: string) =>
    apiRequest<StoreProductDetail>(`/store/products/${encodeURIComponent(slug)}`),

  getCategories: () => apiRequest<Category[]>("/store/categories"),

  getBrands: () => apiRequest<BrandExperience[]>("/store/brands"),

  getBrand: (brand: Brand) => apiRequest<{ brand: BrandExperience; products: StoreProduct[] }>(`/store/brands/${brand}`),

  getSettings: () => apiRequest<PublicSettings>("/store/settings"),

  quote: (input: { items: Array<{ variantId: string; size: string; quantity: number }>; couponCode?: string }) =>
    apiRequest<QuoteResult>("/store/cart/quote", { method: "POST", body: input }),

  checkout: (input: {
    items: Array<{ variantId: string; size: string; quantity: number }>;
    address: AddressInput;
    couponCode?: string;
    paymentMethod: "cod" | "razorpay" | "stripe";
    notes?: string;
  }) =>
    apiRequest<{
      order: Order;
      items: OrderItem[];
      payment: { id: string; status: string; provider: string };
      paymentIntent?: {
        provider: "razorpay" | "stripe";
        keyId?: string;
        providerOrderId?: string | null;
        amount: number;
        currency: string;
      };
    }>("/store/checkout", {
      method: "POST",
      body: input,

    }),

  verifyRazorpay: (input: {
    orderId: string;
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) =>
    apiRequest<{ order: Order }>("/store/checkout/verify", {
      method: "POST",
      body: input,

    }),

  me: () => apiRequest<{ user: CustomerSession["user"] }>("/store/auth/me"),

  login: (input: { email: string; password: string }) =>
    apiRequest<CustomerSession>("/store/auth/login", { method: "POST", body: input }),

  signup: (input: { name: string; email: string; phone: string; password: string }) =>
    apiRequest<SignupResponse>("/store/auth/signup", { method: "POST", body: input }),

  requestOtp: (input: { email: string; purpose: "signup" | "login" }) =>
    apiRequest<OtpRequestResponse>("/store/auth/otp/request", { method: "POST", body: input }),

  verifyOtp: (input: { email: string; code: string; purpose: "signup" | "login" }) =>
    apiRequest<CustomerSession>("/store/auth/otp/verify", { method: "POST", body: input }),

  getGoogleUrl: (next?: string) =>
    apiRequest<{ url: string }>("/store/auth/google/url", { method: "POST", body: { next } }),

  exchangeGoogle: (input: { accessToken: string; refreshToken: string }) =>
    apiRequest<CustomerSession>("/store/auth/google/exchange", { method: "POST", body: input }),

  logout: () =>
    apiRequest<{ ok: boolean }>("/store/auth/logout", {
      method: "POST",

    }),

  getOrders: () =>
    apiRequest<Array<{ order: Order; items: OrderItem[] }>>("/store/orders", {

    }),

  getOrder: (id: string) =>
    apiRequest<OrderDetailData>(`/store/orders/${encodeURIComponent(id)}`, {

    }),

  getAddresses: () =>
    apiRequest<Address[]>("/store/addresses", { token: readCustomerToken() }),

  createAddress: (input: AddressInput) =>
    apiRequest<Address>("/store/addresses", { method: "POST", body: input, token: readCustomerToken() }),

  updateAddress: (id: string, input: Partial<AddressInput>) =>
    apiRequest<Address>(`/store/addresses/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: input,

    }),

  deleteAddress: (id: string) =>
    apiRequest<void>(`/store/addresses/${encodeURIComponent(id)}`, {
      method: "DELETE",

    }),
};
