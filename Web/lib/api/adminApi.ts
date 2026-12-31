import { apiRequest, readAdminToken } from "./client";
import type {
  AdminUser,
  Category,
  Coupon,
  CustomerDetailData,
  CustomerSummary,
  DashboardData,
  DateRangePreset,
  InventoryResponse,
  Order,
  OrderDetailData,
  OrderStatus,
  OrderSummary,
  ProductGroup,
  ProductSavePayload,
  ProductStatus,
  ReportsData,
  SignedUpload,
  StoreSettings,
} from "@/types";

async function adminRequest<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    body?: unknown;
    query?: Record<string, string | number | boolean | undefined>;
  } = {},
): Promise<T> {
  return apiRequest<T>(path, { ...options, token: readAdminToken() });
}

export interface AdminLoginResult {
  admin: AdminUser;
  token: string;
}

export const adminApi = {
  login: (email: string, password: string, rememberMe = false) =>
    apiRequest<AdminLoginResult>("/admin/auth/login", {
      method: "POST",
      body: { email, password, rememberMe },
    }),

  me: () => adminRequest<{ admin: AdminUser }>("/admin/auth/me"),

  logout: () => adminRequest<{ ok: boolean }>("/admin/auth/logout", { method: "POST" }),

  getDashboard: (range: DateRangePreset) =>
    adminRequest<DashboardData>("/admin/reports/dashboard", { query: { range } }),

  getReports: (range: DateRangePreset, compare: boolean) =>
    adminRequest<ReportsData>("/admin/reports", {
      query: { range, compare: compare ? "true" : "false" },
    }),

  getProducts: (params: {
    search?: string;
    categorySlug?: string;
    gender?: string;
    type?: string;
    stockStatus?: string;
    featured?: string;
    status?: string;
  } = {}) => adminRequest<ProductGroup[]>("/admin/products", { query: params }),

  getProduct: (id: string) => adminRequest<ProductGroup>(`/admin/products/${encodeURIComponent(id)}`),

  createProduct: (payload: ProductSavePayload) =>
    adminRequest<ProductGroup>("/admin/products", { method: "POST", body: payload }),

  updateProduct: (id: string, payload: ProductSavePayload) =>
    adminRequest<ProductGroup>(`/admin/products/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: payload,
    }),

  deleteProduct: (id: string) =>
    adminRequest<void>(`/admin/products/${encodeURIComponent(id)}`, { method: "DELETE" }),

  duplicateProduct: (id: string) =>
    adminRequest<ProductGroup>(`/admin/products/${encodeURIComponent(id)}/duplicate`, {
      method: "POST",
    }),

  setProductFeatured: (id: string, isFeatured: boolean) =>
    adminRequest<void>(`/admin/products/${encodeURIComponent(id)}/featured`, {
      method: "PATCH",
      body: { isFeatured },
    }),

  setProductStatus: (id: string, status: ProductStatus) =>
    adminRequest<void>(`/admin/products/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: { status },
    }),

  bulkProducts: (
    ids: string[],
    action:
      | { type: "publish" }
      | { type: "archive" }
      | { type: "delete" }
      | { type: "featured"; value: boolean }
      | { type: "discount"; percent: number },
  ) => adminRequest<void>("/admin/products/bulk", { method: "POST", body: { ids, action } }),

  getCategories: () => adminRequest<Category[]>("/admin/categories"),

  createCategory: (payload: Partial<Category>) =>
    adminRequest<Category>("/admin/categories", { method: "POST", body: payload }),

  updateCategory: (id: string, payload: Partial<Category>) =>
    adminRequest<Category>(`/admin/categories/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: payload,
    }),

  deleteCategory: (id: string) =>
    adminRequest<void>(`/admin/categories/${encodeURIComponent(id)}`, { method: "DELETE" }),

  getOrders: (params: {
    search?: string;
    orderStatus?: string;
    paymentStatus?: string;
    paymentMethod?: string;
    dateFrom?: string;
    dateTo?: string;
  } = {}) =>
    adminRequest<{ orders: OrderSummary[]; counts: Record<string, number> }>("/admin/orders", {
      query: params,
    }),

  getOrder: (id: string) =>
    adminRequest<OrderDetailData>(`/admin/orders/${encodeURIComponent(id)}`),

  updateOrderStatus: (id: string, status: OrderStatus, note?: string, trackingNumber?: string) =>
    adminRequest<Order>(`/admin/orders/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: { status, note, trackingNumber },
    }),

  markOrderPaid: (id: string) =>
    adminRequest<Order>(`/admin/orders/${encodeURIComponent(id)}/mark-paid`, { method: "POST" }),

  addOrderNote: (id: string, note: string) =>
    adminRequest<Order>(`/admin/orders/${encodeURIComponent(id)}/notes`, {
      method: "POST",
      body: { note },
    }),

  cancelOrder: (id: string, reason?: string) =>
    adminRequest<Order>(`/admin/orders/${encodeURIComponent(id)}/cancel`, {
      method: "POST",
      body: { reason },
    }),

  refundOrder: (id: string, reason?: string) =>
    adminRequest<Order>(`/admin/orders/${encodeURIComponent(id)}/refund`, {
      method: "POST",
      body: { reason },
    }),

  getCustomers: (params: { search?: string; verified?: string; spendRange?: string } = {}) =>
    adminRequest<CustomerSummary[]>("/admin/customers", { query: params }),

  getCustomer: (id: string) =>
    adminRequest<CustomerDetailData>(`/admin/customers/${encodeURIComponent(id)}`),

  getInventory: (params: { search?: string; filter?: string } = {}) =>
    adminRequest<InventoryResponse>("/admin/inventory", { query: params }),

  updateStock: (variantId: string, size: string, stock: number) =>
    adminRequest<void>("/admin/inventory/stock", {
      method: "PATCH",
      body: { variantId, size, stock },
    }),

  getCoupons: () => adminRequest<Coupon[]>("/admin/coupons"),

  createCoupon: (payload: {
    code: string;
    description: string;
    type: "percent" | "flat";
    value: number;
    minOrderAmount: number;
    maxDiscountAmount: number | null;
    usageLimit: number;
    validFrom: string;
    validUntil: string;
    isActive: boolean;
  }) => adminRequest<Coupon>("/admin/coupons", { method: "POST", body: payload }),

  updateCoupon: (id: string, payload: Partial<Coupon>) =>
    adminRequest<Coupon>(`/admin/coupons/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: payload,
    }),

  deleteCoupon: (id: string) =>
    adminRequest<void>(`/admin/coupons/${encodeURIComponent(id)}`, { method: "DELETE" }),

  getSettings: () => adminRequest<StoreSettings>("/admin/settings"),

  updateSettings: (payload: Partial<StoreSettings>) =>
    adminRequest<StoreSettings>("/admin/settings", { method: "PATCH", body: payload }),

  signUpload: (payload: { filename: string; contentType: string; folder?: string }) =>
    adminRequest<SignedUpload>("/admin/uploads/sign", { method: "POST", body: payload }),
};
