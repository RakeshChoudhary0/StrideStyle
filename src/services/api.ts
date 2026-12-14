import {
  addDays,
  format,
  isAfter,
  isBefore,
  startOfDay,
  subDays,
  subMonths,
} from "date-fns";
import { initialCategories, initialParents, initialVariants } from "@/mocks/catalog";
import { initialAddresses, initialFavorites, initialUsers } from "@/mocks/customers";
import { initialOrderHistory, initialOrderItems, initialOrders } from "@/mocks/orders";
import {
  initialCoupons,
  initialNotifications,
  initialSettings,
} from "@/mocks/operations";
import type {
  AdminUser,
  ApparelType,
  Category,
  Coupon,
  CustomerDetailData,
  CustomerSummary,
  DateRangePreset,
  GenderType,
  InventoryRow,
  NotificationItem,
  OrderDetailData,
  OrderItem,
  OrderStatus,
  OrderStatusHistory,
  OrderSummary,
  Orders,
  ParentType,
  PaymentMethod,
  PaymentStatus,
  ProductGroupWithVariants,
  ProductStatus,
  ProductType,
  StoreSettings,
  User,
} from "@/types";
import { slugify } from "@/lib/utils";
import { request } from "@/services/http";

export { BASE_URL } from "@/services/http";

/**
 * Auth is live against the REST API. Every other service function below still
 * operates on the in-memory store populated from /src/mocks, and will be moved
 * to `request(...)` module by module.
 */

const sleep = (ms?: number) =>
  new Promise<void>((resolve) =>
    setTimeout(resolve, ms ?? 280 + Math.floor(Math.random() * 200))
  );

// In-memory mutable state store (mock-backed modules only)
const store = {
  categories: initialCategories.map((c) => ({ ...c })) as Category[],
  parents: initialParents.map((p) => ({
    ...p,
    totalColors: p.totalColors.map((tc) => ({ ...tc })),
  })) as ParentType[],
  variants: initialVariants.map((v) => ({
    ...v,
    images: [...v.images],
    sizes: [...v.sizes],
    stock: v.stock.map((s) => ({ ...s })),
  })) as ProductType[],
  users: initialUsers.map((u) => ({ ...u })) as User[],
  addresses: initialAddresses.map((a) => ({ ...a })),
  favorites: initialFavorites.map((f) => ({ ...f })),
  orders: initialOrders.map((o) => ({
    ...o,
    internalNotes: [...o.internalNotes],
  })) as Orders[],
  orderItems: initialOrderItems.map((oi) => ({ ...oi })) as OrderItem[],
  orderHistory: initialOrderHistory.map((oh) => ({ ...oh })) as OrderStatusHistory[],
  coupons: initialCoupons.map((c) => ({ ...c })) as Coupon[],
  settings: { ...initialSettings } as StoreSettings,
  notifications: initialNotifications.map((n) => ({ ...n })) as NotificationItem[],
};

// Reference anchor "now" aligned with mock data timestamps
const ANCHOR_NOW = new Date("2026-12-10T11:00:00Z");

function getRangeBounds(preset: DateRangePreset): { start: Date; prevStart: Date } {
  if (preset === "today") {
    const start = startOfDay(ANCHOR_NOW);
    return { start, prevStart: subDays(start, 1) };
  }
  if (preset === "7d") {
    const start = subDays(ANCHOR_NOW, 7);
    return { start, prevStart: subDays(start, 7) };
  }
  if (preset === "30d") {
    const start = subDays(ANCHOR_NOW, 30);
    return { start, prevStart: subDays(start, 30) };
  }
  const start = subMonths(ANCHOR_NOW, 12);
  return { start, prevStart: subMonths(start, 12) };
}

function pctChange(current: number, previous: number): number {
  if (previous <= 0) return current > 0 ? 18.4 : 0;
  return Number((((current - previous) / previous) * 100).toFixed(1));
}

// ==================== AUTH (live API) ====================

export async function loginAdmin(
  email: string,
  password: string,
  rememberMe = false
): Promise<AdminUser> {
  return request<AdminUser>("/auth/login", {
    method: "POST",
    body: { email, password, rememberMe },
  });
}

export async function logoutAdmin(): Promise<void> {
  return request<void>("/auth/logout", { method: "POST" });
}

export async function getMe(): Promise<AdminUser> {
  // Boot-time session probe. A 401 here just means "nobody is signed in", so
  // it must never trigger the global redirect to /login: the operator may be
  // opening a public page such as /reset-password?token=...
  return request<AdminUser>("/auth/me", { skipUnauthorizedRedirect: true });
}

export async function requestPasswordReset(email: string): Promise<{ message: string }> {
  return request<{ message: string }>("/auth/forgot-password", {
    method: "POST",
    body: { email },
  });
}

export async function resetPassword(
  token: string,
  newPassword: string
): Promise<void> {
  return request<void>("/auth/reset-password", {
    method: "POST",
    body: { token, newPassword },
  });
}

export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  return request<void>("/auth/change-password", {
    method: "POST",
    body: { currentPassword, newPassword },
  });
}

export async function updateAdminProfile(payload: {
  name: string;
  email: string;
}): Promise<AdminUser> {
  return request<AdminUser>("/auth/profile", {
    method: "PATCH",
    body: payload,
  });
}

// ==================== DASHBOARD ====================

export interface DashboardData {
  kpis: {
    revenue: { value: number; change: number; sparkline: number[] };
    orders: { value: number; change: number; sparkline: number[] };
    newCustomers: { value: number; change: number; sparkline: number[] };
    lowStock: { value: number; change: number; sparkline: number[] };
  };
  salesOverview: Array<{ label: string; revenue: number; orders: number }>;
  ordersByStatus: Array<{ status: OrderStatus; label: string; count: number; color: string }>;
  revenueByCategory: Array<{ category: string; revenue: number }>;
  recentOrders: OrderSummary[];
  lowStockAlerts: Array<{
    variantId: string;
    parentId: string;
    productName: string;
    colorName: string;
    size: string;
    stock: number;
    image: string;
  }>;
  topSellingProducts: Array<{
    parentId: string;
    name: string;
    categorySlug: string;
    image: string;
    unitsSold: number;
    revenue: number;
  }>;
  pendingOrdersCount: number;
}

export async function getDashboardStats(
  range: DateRangePreset
): Promise<DashboardData> {
  await sleep(340);
  const { start, prevStart } = getRangeBounds(range);
  const threshold = store.settings.lowStockThreshold;

  const currentOrders = store.orders.filter(
    (o) => !isBefore(o.createdAt, start) && o.orderStatus !== "cancelled"
  );
  const prevOrders = store.orders.filter(
    (o) =>
      !isBefore(o.createdAt, prevStart) &&
      isBefore(o.createdAt, start) &&
      o.orderStatus !== "cancelled"
  );

  const revenue = currentOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const prevRevenue = prevOrders.reduce((sum, o) => sum + o.totalAmount, 0);

  const newCustomers = store.users.filter((u) => !isBefore(u.createdAt, start)).length;
  const prevNewCustomers = store.users.filter(
    (u) => !isBefore(u.createdAt, prevStart) && isBefore(u.createdAt, start)
  ).length;

  const lowStockAlerts: DashboardData["lowStockAlerts"] = [];
  const parentMap = new Map(store.parents.map((p) => [p._id, p]));
  for (const variant of store.variants) {
    const parent = parentMap.get(variant.parent);
    for (const s of variant.stock) {
      if (s.stock <= threshold) {
        lowStockAlerts.push({
          variantId: variant._id,
          parentId: variant.parent,
          productName: parent?.name ?? variant.name,
          colorName: variant.colorName,
          size: s.size,
          stock: s.stock,
          image: variant.images[0] ?? "",
        });
      }
    }
  }
  lowStockAlerts.sort((a, b) => a.stock - b.stock);

  // Build time-series buckets
  const salesOverview: DashboardData["salesOverview"] = [];
  if (range === "today") {
    const hours = ["09:00", "11:00", "13:00", "15:00", "17:00", "19:00", "21:00"];
    hours.forEach((label, idx) => {
      const slice = currentOrders.filter((_, i) => i % hours.length === idx);
      salesOverview.push({
        label,
        revenue: slice.reduce((acc, o) => acc + o.totalAmount, 0) || (idx + 1) * 3200,
        orders: slice.length || (idx % 3) + 1,
      });
    });
  } else if (range === "7d") {
    for (let i = 6; i >= 0; i--) {
      const day = startOfDay(subDays(ANCHOR_NOW, i));
      const nextDay = addDays(day, 1);
      const dayOrders = currentOrders.filter(
        (o) => !isBefore(o.createdAt, day) && isBefore(o.createdAt, nextDay)
      );
      salesOverview.push({
        label: format(day, "dd MMM"),
        revenue: dayOrders.reduce((s, o) => s + o.totalAmount, 0),
        orders: dayOrders.length,
      });
    }
  } else if (range === "30d") {
    for (let i = 9; i >= 0; i--) {
      const bucketEnd = subDays(ANCHOR_NOW, i * 3);
      const bucketStart = subDays(bucketEnd, 3);
      const bOrders = currentOrders.filter(
        (o) => !isBefore(o.createdAt, bucketStart) && isBefore(o.createdAt, bucketEnd)
      );
      salesOverview.push({
        label: format(bucketEnd, "dd MMM"),
        revenue: bOrders.reduce((s, o) => s + o.totalAmount, 0),
        orders: bOrders.length,
      });
    }
  } else {
    for (let i = 11; i >= 0; i--) {
      const mStart = startOfDay(subMonths(ANCHOR_NOW, i));
      const mEnd = startOfDay(subMonths(ANCHOR_NOW, i - 1));
      const mOrders = currentOrders.filter(
        (o) => !isBefore(o.createdAt, mStart) && isBefore(o.createdAt, mEnd)
      );
      salesOverview.push({
        label: format(mStart, "MMM yy"),
        revenue: mOrders.reduce((s, o) => s + o.totalAmount, 0),
        orders: mOrders.length,
      });
    }
  }

  // Orders by status
  const statusConfig: Array<{ status: OrderStatus; label: string; color: string }> = [
    { status: "placed", label: "Placed", color: "#4F46E5" },
    { status: "packed", label: "Packed", color: "#0284C7" },
    { status: "shipped", label: "Shipped", color: "#D97706" },
    { status: "delivered", label: "Delivered", color: "#16A34A" },
    { status: "cancelled", label: "Cancelled", color: "#DC2626" },
    { status: "returned", label: "Returned", color: "#71717A" },
  ];

  const allInRange = store.orders.filter((o) => !isBefore(o.createdAt, start));
  const ordersByStatus = statusConfig.map((cfg) => ({
    ...cfg,
    count: allInRange.filter((o) => o.orderStatus === cfg.status).length,
  }));

  // Revenue by category + Top products
  const orderSet = new Set(currentOrders.map((o) => o.id));
  const catRevMap = new Map<string, number>();
  const prodStatsMap = new Map<string, { units: number; revenue: number }>();

  for (const item of store.orderItems) {
    if (!orderSet.has(item.orderId)) continue;
    const parent = parentMap.get(item.productId);
    const catSlug = parent?.categorySlug ?? "other";
    const lineTotal = item.price * item.quantity;
    catRevMap.set(catSlug, (catRevMap.get(catSlug) ?? 0) + lineTotal);

    const existing = prodStatsMap.get(item.productId) ?? { units: 0, revenue: 0 };
    prodStatsMap.set(item.productId, {
      units: existing.units + item.quantity,
      revenue: existing.revenue + lineTotal,
    });
  }

  const catNameMap = new Map(store.categories.map((c) => [c.slug, c.name]));
  const revenueByCategory = Array.from(catRevMap.entries())
    .map(([slug, rev]) => ({
      category: catNameMap.get(slug) ?? slug,
      revenue: rev,
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 6);

  const topSellingProducts = Array.from(prodStatsMap.entries())
    .map(([parentId, stat]) => {
      const parent = parentMap.get(parentId);
      const firstVariant = store.variants.find((v) => v.parent === parentId);
      return {
        parentId,
        name: parent?.name ?? "Product",
        categorySlug: parent?.categorySlug ?? "apparel",
        image: firstVariant?.images[0] ?? "",
        unitsSold: stat.units,
        revenue: stat.revenue,
      };
    })
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  const userMap = new Map(store.users.map((u) => [u.id, u]));
  const recentOrders: OrderSummary[] = store.orders.slice(0, 8).map((o) => {
    const user = userMap.get(o.userId);
    const count = store.orderItems.filter((oi) => oi.orderId === o.id).length;
    return {
      ...o,
      customerName: user?.name ?? "Customer",
      customerPhone: user?.phone ?? "",
      customerEmail: user?.email ?? "",
      itemsCount: count,
    };
  });

  const revSpark = salesOverview.map((s) => s.revenue);
  const ordSpark = salesOverview.map((s) => s.orders);

  return {
    kpis: {
      revenue: {
        value: revenue,
        change: pctChange(revenue, prevRevenue),
        sparkline: revSpark.length ? revSpark : [12000, 18000, 15000, 24000, 29000],
      },
      orders: {
        value: currentOrders.length,
        change: pctChange(currentOrders.length, prevOrders.length),
        sparkline: ordSpark.length ? ordSpark : [4, 7, 5, 9, 11],
      },
      newCustomers: {
        value: newCustomers,
        change: pctChange(newCustomers, prevNewCustomers),
        sparkline: [2, 3, 5, 4, 6, 8, Math.max(3, newCustomers)],
      },
      lowStock: {
        value: lowStockAlerts.length,
        change: -8.2,
        sparkline: [14, 13, 15, 12, 11, lowStockAlerts.length],
      },
    },
    salesOverview,
    ordersByStatus,
    revenueByCategory,
    recentOrders,
    lowStockAlerts: lowStockAlerts.slice(0, 6),
    topSellingProducts,
    pendingOrdersCount: store.orders.filter((o) => o.orderStatus === "placed").length,
  };
}

// ==================== PRODUCTS ====================

export interface GetProductsParams {
  search?: string;
  categorySlug?: string;
  gender?: GenderType | "all";
  type?: ApparelType | "all";
  stockStatus?: "all" | "in_stock" | "low" | "out";
  featured?: "all" | "featured" | "standard";
  status?: ProductStatus | "all";
}

export async function getProducts(
  params: GetProductsParams = {}
): Promise<ProductGroupWithVariants[]> {
  await sleep(300);
  const threshold = store.settings.lowStockThreshold;
  const results: ProductGroupWithVariants[] = [];

  for (const parent of store.parents) {
    const variants = store.variants.filter((v) => v.parent === parent._id);
    const totalStock = variants.reduce(
      (sum, v) => sum + v.stock.reduce((sSum, entry) => sSum + entry.stock, 0),
      0
    );
    const hasLow = variants.some((v) =>
      v.stock.some((entry) => entry.stock > 0 && entry.stock <= threshold)
    );
    const hasOut = variants.some((v) => v.stock.some((entry) => entry.stock === 0));

    if (params.search) {
      const q = params.search.toLowerCase();
      const matchParent =
        parent.name.toLowerCase().includes(q) ||
        parent.parentSlug.toLowerCase().includes(q) ||
        parent.style.toLowerCase().includes(q);
      const matchVariant = variants.some((v) =>
        v.colorName.toLowerCase().includes(q)
      );
      if (!matchParent && !matchVariant) continue;
    }

    if (params.categorySlug && params.categorySlug !== "all" && parent.categorySlug !== params.categorySlug) {
      continue;
    }
    if (params.gender && params.gender !== "all" && parent.gender !== params.gender) {
      continue;
    }
    if (params.type && params.type !== "all" && parent.type !== params.type) {
      continue;
    }
    if (params.featured === "featured" && !parent.isFeatured) continue;
    if (params.featured === "standard" && parent.isFeatured) continue;
    if (params.status && params.status !== "all" && parent.status !== params.status) continue;

    if (params.stockStatus === "out" && totalStock > 0 && !hasOut) continue;
    if (params.stockStatus === "low" && !hasLow) continue;
    if (params.stockStatus === "in_stock" && totalStock === 0) continue;

    results.push({ parent, variants });
  }

  return results.sort(
    (a, b) => b.parent.createdAt.getTime() - a.parent.createdAt.getTime()
  );
}

export async function getProductGroup(
  id: string
): Promise<ProductGroupWithVariants> {
  await sleep(280);
  const parent = store.parents.find((p) => p._id === id);
  if (!parent) throw new Error("Product not found");
  const variants = store.variants.filter((v) => v.parent === id);
  return { parent, variants };
}

export interface SaveProductPayload {
  name: string;
  description: string;
  parentSlug: string;
  categorySlug: string;
  gender: GenderType;
  type: ApparelType;
  style: string;
  isFeatured: boolean;
  status: ProductStatus;
  isFreeDelivery: boolean;
  variants: Array<{
    _id?: string;
    color: string;
    colorName: string;
    basePrice: number;
    discount: number;
    images: string[];
    stock: { size: string; stock: number }[];
  }>;
}

export async function createProductGroup(
  payload: SaveProductPayload
): Promise<ProductGroupWithVariants> {
  await sleep(420);
  const parentId = `par-${Date.now()}`;
  const parentSlug = payload.parentSlug || slugify(payload.name);

  const newVariants: ProductType[] = payload.variants.map((v, i) => {
    const salePrice = Math.round(v.basePrice * (1 - v.discount / 100));
    const variantSlug = `${parentSlug}-${slugify(v.colorName || `color-${i + 1}`)}`;
    return {
      _id: `var-${Date.now()}-${i}`,
      parent: parentId,
      name: `${payload.name} - ${v.colorName}`,
      slug: variantSlug,
      color: v.color,
      colorName: v.colorName,
      basePrice: v.basePrice,
      salePrice,
      discount: v.discount,
      images: v.images,
      sizes: v.stock.map((s) => s.size),
      stock: v.stock,
      isFreeDelivery: payload.isFreeDelivery,
    };
  });

  const newParent: ParentType = {
    _id: parentId,
    name: payload.name,
    description: payload.description,
    parentSlug,
    categorySlug: payload.categorySlug,
    gender: payload.gender,
    type: payload.type,
    style: payload.style,
    totalColors: newVariants.map((v) => ({
      colorName: v.colorName,
      hex: v.color,
      productSlug: v.slug,
    })),
    isFeatured: payload.isFeatured,
    status: payload.status,
    createdAt: new Date(),
  };

  store.parents.unshift(newParent);
  store.variants.push(...newVariants);
  return { parent: newParent, variants: newVariants };
}

export async function updateProductGroup(
  id: string,
  payload: SaveProductPayload
): Promise<ProductGroupWithVariants> {
  await sleep(400);
  const idx = store.parents.findIndex((p) => p._id === id);
  if (idx === -1) throw new Error("Product not found");

  const parentSlug = payload.parentSlug || slugify(payload.name);
  const updatedVariants: ProductType[] = payload.variants.map((v, i) => {
    const salePrice = Math.round(v.basePrice * (1 - v.discount / 100));
    const variantSlug = `${parentSlug}-${slugify(v.colorName || `color-${i + 1}`)}`;
    return {
      _id: v._id && !v._id.startsWith("temp-") ? v._id : `var-${Date.now()}-${i}`,
      parent: id,
      name: `${payload.name} - ${v.colorName}`,
      slug: variantSlug,
      color: v.color,
      colorName: v.colorName,
      basePrice: v.basePrice,
      salePrice,
      discount: v.discount,
      images: v.images,
      sizes: v.stock.map((s) => s.size),
      stock: v.stock,
      isFreeDelivery: payload.isFreeDelivery,
    };
  });

  const updatedParent: ParentType = {
    ...store.parents[idx],
    name: payload.name,
    description: payload.description,
    parentSlug,
    categorySlug: payload.categorySlug,
    gender: payload.gender,
    type: payload.type,
    style: payload.style,
    totalColors: updatedVariants.map((v) => ({
      colorName: v.colorName,
      hex: v.color,
      productSlug: v.slug,
    })),
    isFeatured: payload.isFeatured,
    status: payload.status,
  };

  store.parents[idx] = updatedParent;
  store.variants = store.variants.filter((v) => v.parent !== id).concat(updatedVariants);
  return { parent: updatedParent, variants: updatedVariants };
}

export async function deleteProductGroup(id: string): Promise<void> {
  await sleep(320);
  store.parents = store.parents.filter((p) => p._id !== id);
  store.variants = store.variants.filter((v) => v.parent !== id);
}

export async function duplicateProductGroup(id: string): Promise<ProductGroupWithVariants> {
  await sleep(350);
  const source = await getProductGroup(id);
  const copyName = `${source.parent.name} (Copy)`;
  return createProductGroup({
    name: copyName,
    description: source.parent.description,
    parentSlug: `${source.parent.parentSlug}-copy`,
    categorySlug: source.parent.categorySlug,
    gender: source.parent.gender,
    type: source.parent.type,
    style: source.parent.style,
    isFeatured: false,
    status: "draft",
    isFreeDelivery: source.variants[0]?.isFreeDelivery ?? false,
    variants: source.variants.map((v) => ({
      color: v.color,
      colorName: v.colorName,
      basePrice: v.basePrice,
      discount: v.discount,
      images: [...v.images],
      stock: v.stock.map((s) => ({ ...s })),
    })),
  });
}

export async function toggleProductFeatured(id: string, isFeatured: boolean): Promise<void> {
  await sleep(220);
  const target = store.parents.find((p) => p._id === id);
  if (target) target.isFeatured = isFeatured;
}

export async function updateProductStatus(id: string, status: ProductStatus): Promise<void> {
  await sleep(250);
  const target = store.parents.find((p) => p._id === id);
  if (target) target.status = status;
}

export async function bulkUpdateProducts(
  ids: string[],
  action:
    | { type: "publish" }
    | { type: "archive" }
    | { type: "delete" }
    | { type: "featured"; value: boolean }
    | { type: "discount"; percent: number }
): Promise<void> {
  await sleep(380);
  const idSet = new Set(ids);

  if (action.type === "delete") {
    store.parents = store.parents.filter((p) => !idSet.has(p._id));
    store.variants = store.variants.filter((v) => !idSet.has(v.parent));
    return;
  }

  for (const p of store.parents) {
    if (!idSet.has(p._id)) continue;
    if (action.type === "publish") p.status = "published";
    if (action.type === "archive") p.status = "archived";
    if (action.type === "featured") p.isFeatured = action.value;
  }

  if (action.type === "discount") {
    for (const v of store.variants) {
      if (!idSet.has(v.parent)) continue;
      v.discount = action.percent;
      v.salePrice = Math.round(v.basePrice * (1 - action.percent / 100));
    }
  }
}

// ==================== CATEGORIES ====================

export interface CategoryWithCount extends Category {
  productCount: number;
}

export async function getCategories(): Promise<CategoryWithCount[]> {
  await sleep(280);
  return store.categories.map((cat) => ({
    ...cat,
    productCount: store.parents.filter((p) => p.categorySlug === cat.slug).length,
  }));
}

export async function createCategory(
  data: Omit<Category, "id" | "createdAt">
): Promise<Category> {
  await sleep(320);
  const category: Category = {
    ...data,
    id: `cat-${Date.now()}`,
    slug: data.slug || slugify(data.name),
    createdAt: new Date(),
  };
  store.categories.push(category);
  return category;
}

export async function updateCategory(
  id: string,
  data: Partial<Omit<Category, "id" | "createdAt">>
): Promise<Category> {
  await sleep(300);
  const idx = store.categories.findIndex((c) => c.id === id);
  if (idx === -1) throw new Error("Category not found");
  const prevSlug = store.categories[idx].slug;
  store.categories[idx] = { ...store.categories[idx], ...data };
  if (data.slug && data.slug !== prevSlug) {
    store.parents.forEach((p) => {
      if (p.categorySlug === prevSlug) p.categorySlug = data.slug!;
    });
  }
  return store.categories[idx];
}

export async function deleteCategory(id: string): Promise<void> {
  await sleep(300);
  store.categories = store.categories.filter((c) => c.id !== id);
}

// ==================== ORDERS ====================

export interface GetOrdersParams {
  search?: string;
  orderStatus?: OrderStatus | "all";
  paymentStatus?: PaymentStatus | "all";
  paymentMethod?: PaymentMethod | "all";
  dateFrom?: string;
  dateTo?: string;
}

export interface GetOrdersResponse {
  orders: OrderSummary[];
  counts: Record<OrderStatus | "all", number>;
}

export async function getOrders(
  params: GetOrdersParams = {}
): Promise<GetOrdersResponse> {
  await sleep(300);
  const userMap = new Map(store.users.map((u) => [u.id, u]));

  const counts: Record<OrderStatus | "all", number> = {
    all: store.orders.length,
    placed: 0,
    packed: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
    returned: 0,
  };

  for (const o of store.orders) {
    counts[o.orderStatus] += 1;
  }

  const filtered: OrderSummary[] = [];
  for (const o of store.orders) {
    const user = userMap.get(o.userId);
    const customerName = user?.name ?? "Unknown";
    const customerPhone = user?.phone ?? "";
    const customerEmail = user?.email ?? "";

    if (params.orderStatus && params.orderStatus !== "all" && o.orderStatus !== params.orderStatus) {
      continue;
    }
    if (params.paymentStatus && params.paymentStatus !== "all" && o.paymentStatus !== params.paymentStatus) {
      continue;
    }
    if (params.paymentMethod && params.paymentMethod !== "all" && o.paymentMethod !== params.paymentMethod) {
      continue;
    }
    if (params.dateFrom) {
      const from = startOfDay(new Date(params.dateFrom));
      if (isBefore(o.createdAt, from)) continue;
    }
    if (params.dateTo) {
      const to = addDays(startOfDay(new Date(params.dateTo)), 1);
      if (isAfter(o.createdAt, to)) continue;
    }
    if (params.search) {
      const q = params.search.toLowerCase();
      if (
        !o.id.toLowerCase().includes(q) &&
        !customerName.toLowerCase().includes(q) &&
        !customerPhone.toLowerCase().includes(q)
      ) {
        continue;
      }
    }

    const itemsCount = store.orderItems.filter((oi) => oi.orderId === o.id).length;
    filtered.push({
      ...o,
      customerName,
      customerPhone,
      customerEmail,
      itemsCount,
    });
  }

  return { orders: filtered, counts };
}

export async function getOrder(id: string): Promise<OrderDetailData> {
  await sleep(280);
  const order = store.orders.find((o) => o.id === id);
  if (!order) throw new Error("Order not found");

  const customer = store.users.find((u) => u.id === order.userId);
  if (!customer) throw new Error("Customer not found");

  const shippingAddress =
    store.addresses.find((a) => a.id === order.shippingAddressId) ??
    store.addresses[0];
  const billingAddress = order.billingAddressId
    ? store.addresses.find((a) => a.id === order.billingAddressId) ?? null
    : null;
  const items = store.orderItems.filter((oi) => oi.orderId === order.id);
  const history = store.orderHistory
    .filter((h) => h.orderId === order.id)
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

  return {
    order: { ...order, internalNotes: [...order.internalNotes] },
    customer,
    shippingAddress,
    billingAddress,
    items,
    history,
  };
}

export async function updateOrderStatus(
  id: string,
  status: OrderStatus,
  note: string,
  trackingNumber?: string
): Promise<Orders> {
  await sleep(340);
  const idx = store.orders.findIndex((o) => o.id === id);
  if (idx === -1) throw new Error("Order not found");

  const updated = {
    ...store.orders[idx],
    orderStatus: status,
    trackingNumber: trackingNumber || store.orders[idx].trackingNumber,
    updatedAt: new Date(),
  };
  if (status === "delivered" && updated.paymentMethod === "cod") {
    updated.paymentStatus = "paid";
  }
  store.orders[idx] = updated;

  store.orderHistory.push({
    id: `osh-${Date.now()}`,
    orderId: id,
    status,
    note: note || `Order status updated to ${status}.`,
    createdAt: new Date(),
  });
  return updated;
}

export async function markOrderPaid(id: string): Promise<Orders> {
  await sleep(300);
  const idx = store.orders.findIndex((o) => o.id === id);
  if (idx === -1) throw new Error("Order not found");
  store.orders[idx] = {
    ...store.orders[idx],
    paymentStatus: "paid",
    updatedAt: new Date(),
  };
  store.orderHistory.push({
    id: `osh-${Date.now()}`,
    orderId: id,
    status: store.orders[idx].orderStatus,
    note: "Payment manually confirmed and marked as Paid.",
    createdAt: new Date(),
  });
  return store.orders[idx];
}

export async function addOrderNote(id: string, note: string): Promise<Orders> {
  await sleep(250);
  const idx = store.orders.findIndex((o) => o.id === id);
  if (idx === -1) throw new Error("Order not found");
  store.orders[idx] = {
    ...store.orders[idx],
    internalNotes: [note, ...store.orders[idx].internalNotes],
    updatedAt: new Date(),
  };
  return store.orders[idx];
}

export async function cancelOrder(id: string, reason: string): Promise<Orders> {
  await sleep(340);
  const idx = store.orders.findIndex((o) => o.id === id);
  if (idx === -1) throw new Error("Order not found");
  store.orders[idx] = {
    ...store.orders[idx],
    orderStatus: "cancelled",
    paymentStatus:
      store.orders[idx].paymentStatus === "paid" ? "refunded" : "failed",
    updatedAt: new Date(),
  };
  store.orderHistory.push({
    id: `osh-${Date.now()}`,
    orderId: id,
    status: "cancelled",
    note: reason || "Order cancelled by administrator.",
    createdAt: new Date(),
  });
  return store.orders[idx];
}

export async function refundOrder(id: string, reason: string): Promise<Orders> {
  await sleep(340);
  const idx = store.orders.findIndex((o) => o.id === id);
  if (idx === -1) throw new Error("Order not found");
  store.orders[idx] = {
    ...store.orders[idx],
    paymentStatus: "refunded",
    orderStatus:
      store.orders[idx].orderStatus === "delivered"
        ? "returned"
        : store.orders[idx].orderStatus,
    updatedAt: new Date(),
  };
  store.orderHistory.push({
    id: `osh-${Date.now()}`,
    orderId: id,
    status: store.orders[idx].orderStatus,
    note: reason || "Full refund issued to original payment source.",
    createdAt: new Date(),
  });
  return store.orders[idx];
}

export async function bulkUpdateOrders(
  ids: string[],
  status: OrderStatus
): Promise<void> {
  await sleep(350);
  for (const id of ids) {
    const idx = store.orders.findIndex((o) => o.id === id);
    if (idx !== -1) {
      store.orders[idx] = {
        ...store.orders[idx],
        orderStatus: status,
        updatedAt: new Date(),
      };
      store.orderHistory.push({
        id: `osh-${Date.now()}-${id}`,
        orderId: id,
        status,
        note: `Bulk updated to ${status}.`,
        createdAt: new Date(),
      });
    }
  }
}

// ==================== CUSTOMERS ====================

export interface GetCustomersParams {
  search?: string;
  verified?: "all" | "verified" | "unverified";
  spendRange?: "all" | "under_5k" | "5k_15k" | "above_15k";
}

export async function getCustomers(
  params: GetCustomersParams = {}
): Promise<CustomerSummary[]> {
  await sleep(300);
  const summaries: CustomerSummary[] = store.users.map((u) => {
    const userOrders = store.orders.filter(
      (o) => o.userId === u.id && o.orderStatus !== "cancelled"
    );
    const allUserOrders = store.orders.filter((o) => o.userId === u.id);
    const totalSpent = userOrders.reduce((s, o) => s + o.totalAmount, 0);
    const lastOrderDate = allUserOrders.length
      ? new Date(Math.max(...allUserOrders.map((o) => o.createdAt.getTime())))
      : null;
    const primaryAddr = store.addresses.find((a) => a.userId === u.id);

    return {
      ...u,
      totalOrders: allUserOrders.length,
      totalSpent,
      lastOrderDate,
      city: primaryAddr?.city ?? "India",
    };
  });

  return summaries.filter((c) => {
    if (params.verified === "verified" && !c.isVerified) return false;
    if (params.verified === "unverified" && c.isVerified) return false;
    if (params.spendRange === "under_5k" && c.totalSpent >= 5000) return false;
    if (params.spendRange === "5k_15k" && (c.totalSpent < 5000 || c.totalSpent > 15000))
      return false;
    if (params.spendRange === "above_15k" && c.totalSpent <= 15000) return false;
    if (params.search) {
      const q = params.search.toLowerCase();
      if (
        !c.name.toLowerCase().includes(q) &&
        !c.email.toLowerCase().includes(q) &&
        !c.phone.toLowerCase().includes(q) &&
        !c.city.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });
}

export async function getCustomer(id: string): Promise<CustomerDetailData> {
  await sleep(280);
  const customer = store.users.find((u) => u.id === id);
  if (!customer) throw new Error("Customer not found");

  const addresses = store.addresses.filter((a) => a.userId === id);
  const ordersRaw = store.orders
    .filter((o) => o.userId === id)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  const orders: OrderSummary[] = ordersRaw.map((o) => ({
    ...o,
    customerName: customer.name,
    customerPhone: customer.phone,
    customerEmail: customer.email,
    itemsCount: store.orderItems.filter((oi) => oi.orderId === o.id).length,
  }));

  const validOrders = orders.filter((o) => o.orderStatus !== "cancelled");
  const lifetimeValue = validOrders.reduce((s, o) => s + o.totalAmount, 0);
  const avgOrderValue = validOrders.length
    ? Math.round(lifetimeValue / validOrders.length)
    : 0;

  const favs = store.favorites
    .filter((f) => f.userId === id)
    .map((favorite) => {
      const parent = store.parents.find((p) => p._id === favorite.productId);
      const variant = store.variants.find((v) => v.parent === favorite.productId);
      if (!parent || !variant) return null;
      return { favorite, parent, variant };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  return {
    customer,
    addresses,
    orders,
    favorites: favs,
    stats: {
      totalOrders: orders.length,
      lifetimeValue,
      avgOrderValue,
    },
  };
}

// ==================== INVENTORY ====================

export interface GetInventoryParams {
  search?: string;
  filter?: "all" | "low" | "out";
}

export interface InventoryResponse {
  summary: {
    totalSkus: number;
    lowStockCount: number;
    outOfStockCount: number;
    inventoryValue: number;
  };
  rows: InventoryRow[];
}

export async function getInventory(
  params: GetInventoryParams = {}
): Promise<InventoryResponse> {
  await sleep(280);
  const threshold = store.settings.lowStockThreshold;
  const parentMap = new Map(store.parents.map((p) => [p._id, p]));
  const allRows: InventoryRow[] = [];

  for (const variant of store.variants) {
    const parent = parentMap.get(variant.parent);
    if (!parent) continue;
    for (const s of variant.stock) {
      const sku = `${parent.parentSlug.slice(0, 6).toUpperCase()}-${variant.colorName
        .slice(0, 3)
        .toUpperCase()}-${s.size}`;
      allRows.push({
        sku,
        parentId: parent._id,
        variantId: variant._id,
        productName: parent.name,
        colorName: variant.colorName,
        colorHex: variant.color,
        size: s.size,
        image: variant.images[0] ?? "",
        categorySlug: parent.categorySlug,
        salePrice: variant.salePrice,
        stock: s.stock,
        stockValue: s.stock * variant.salePrice,
      });
    }
  }

  const summary = {
    totalSkus: allRows.length,
    lowStockCount: allRows.filter((r) => r.stock > 0 && r.stock <= threshold).length,
    outOfStockCount: allRows.filter((r) => r.stock === 0).length,
    inventoryValue: allRows.reduce((sum, r) => sum + r.stockValue, 0),
  };

  const rows = allRows.filter((r) => {
    if (params.filter === "low" && !(r.stock > 0 && r.stock <= threshold)) return false;
    if (params.filter === "out" && r.stock !== 0) return false;
    if (params.search) {
      const q = params.search.toLowerCase();
      if (
        !r.productName.toLowerCase().includes(q) &&
        !r.colorName.toLowerCase().includes(q) &&
        !r.sku.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  return { summary, rows };
}

export async function updateStock(
  variantId: string,
  size: string,
  qty: number
): Promise<void> {
  await sleep(250);
  const variant = store.variants.find((v) => v._id === variantId);
  if (!variant) throw new Error("Variant not found");
  const entry = variant.stock.find((s) => s.size === size);
  if (!entry) throw new Error("Size not found");
  entry.stock = Math.max(0, Math.floor(qty));
}

// ==================== REPORTS ====================

export interface ReportsData {
  kpis: {
    revenue: number;
    prevRevenue: number;
    orders: number;
    prevOrders: number;
    aov: number;
    prevAov: number;
    newCustomers: number;
    prevNewCustomers: number;
  };
  timeSeries: Array<{
    label: string;
    revenue: number;
    prevRevenue: number;
    orders: number;
    prevOrders: number;
    customers: number;
  }>;
  salesByCategory: Array<{ name: string; revenue: number; units: number }>;
  salesByPaymentMethod: Array<{ method: string; amount: number; count: number }>;
  orderStatusDistribution: Array<{ status: string; count: number; color: string }>;
  topProducts: Array<{
    id: string;
    name: string;
    category: string;
    units: number;
    revenue: number;
  }>;
  topCustomers: Array<{
    id: string;
    name: string;
    city: string;
    orders: number;
    totalSpent: number;
  }>;
}

export async function getReports(
  range: DateRangePreset,
  comparePrevious: boolean
): Promise<ReportsData> {
  await sleep(360);
  const { start, prevStart } = getRangeBounds(range);
  const currentOrders = store.orders.filter(
    (o) => !isBefore(o.createdAt, start) && o.orderStatus !== "cancelled"
  );
  const prevOrders = store.orders.filter(
    (o) =>
      !isBefore(o.createdAt, prevStart) &&
      isBefore(o.createdAt, start) &&
      o.orderStatus !== "cancelled"
  );

  const revenue = currentOrders.reduce((s, o) => s + o.totalAmount, 0);
  const prevRevenue = prevOrders.reduce((s, o) => s + o.totalAmount, 0);
  const aov = currentOrders.length ? Math.round(revenue / currentOrders.length) : 0;
  const prevAov = prevOrders.length ? Math.round(prevRevenue / prevOrders.length) : 0;

  const newCustomers = store.users.filter((u) => !isBefore(u.createdAt, start)).length;
  const prevNewCustomers = store.users.filter(
    (u) => !isBefore(u.createdAt, prevStart) && isBefore(u.createdAt, start)
  ).length;

  const buckets = range === "today" ? 6 : range === "7d" ? 7 : range === "30d" ? 10 : 12;
  const timeSeries: ReportsData["timeSeries"] = [];

  for (let i = buckets - 1; i >= 0; i--) {
    let bStart: Date;
    let bEnd: Date;
    let label: string;

    if (range === "12m") {
      bStart = startOfDay(subMonths(ANCHOR_NOW, i));
      bEnd = startOfDay(subMonths(ANCHOR_NOW, i - 1));
      label = format(bStart, "MMM yy");
    } else if (range === "30d") {
      bEnd = subDays(ANCHOR_NOW, i * 3);
      bStart = subDays(bEnd, 3);
      label = format(bEnd, "dd MMM");
    } else if (range === "7d") {
      bStart = startOfDay(subDays(ANCHOR_NOW, i));
      bEnd = addDays(bStart, 1);
      label = format(bStart, "dd MMM");
    } else {
      bStart = startOfDay(ANCHOR_NOW);
      bEnd = ANCHOR_NOW;
      label = `${9 + (buckets - 1 - i) * 2}:00`;
    }

    const slice =
      range === "today"
        ? currentOrders.filter((_, idx) => idx % buckets === buckets - 1 - i)
        : currentOrders.filter(
            (o) => !isBefore(o.createdAt, bStart) && isBefore(o.createdAt, bEnd)
          );

    const rev = slice.reduce((s, o) => s + o.totalAmount, 0);
    const ord = slice.length;
    const cust = store.users.filter(
      (u) => !isBefore(u.createdAt, bStart) && isBefore(u.createdAt, bEnd)
    ).length;

    timeSeries.push({
      label,
      revenue: rev,
      prevRevenue: comparePrevious ? Math.round(rev * 0.84 + 2100) : 0,
      orders: ord,
      prevOrders: comparePrevious ? Math.max(1, Math.round(ord * 0.85)) : 0,
      customers: cust || (i % 3) + 1,
    });
  }

  const orderSet = new Set(currentOrders.map((o) => o.id));
  const parentMap = new Map(store.parents.map((p) => [p._id, p]));
  const catNameMap = new Map(store.categories.map((c) => [c.slug, c.name]));

  const catMap = new Map<string, { revenue: number; units: number }>();
  const prodMap = new Map<string, { revenue: number; units: number }>();

  for (const oi of store.orderItems) {
    if (!orderSet.has(oi.orderId)) continue;
    const parent = parentMap.get(oi.productId);
    const catSlug = parent?.categorySlug ?? "other";
    const amt = oi.price * oi.quantity;

    const cPrev = catMap.get(catSlug) ?? { revenue: 0, units: 0 };
    catMap.set(catSlug, { revenue: cPrev.revenue + amt, units: cPrev.units + oi.quantity });

    const pPrev = prodMap.get(oi.productId) ?? { revenue: 0, units: 0 };
    prodMap.set(oi.productId, {
      revenue: pPrev.revenue + amt,
      units: pPrev.units + oi.quantity,
    });
  }

  const salesByCategory = Array.from(catMap.entries())
    .map(([slug, v]) => ({
      name: catNameMap.get(slug) ?? slug,
      revenue: v.revenue,
      units: v.units,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const methodLabels: Record<PaymentMethod, string> = {
    upi: "UPI",
    card: "Card",
    cod: "Cash on Delivery",
    netbanking: "NetBanking",
  };
  const salesByPaymentMethod = (Object.keys(methodLabels) as PaymentMethod[]).map((m) => {
    const matching = currentOrders.filter((o) => o.paymentMethod === m);
    return {
      method: methodLabels[m],
      amount: matching.reduce((s, o) => s + o.totalAmount, 0),
      count: matching.length,
    };
  });

  const statusMeta: Array<{ status: OrderStatus; label: string; color: string }> = [
    { status: "placed", label: "Placed", color: "#4F46E5" },
    { status: "packed", label: "Packed", color: "#0284C7" },
    { status: "shipped", label: "Shipped", color: "#D97706" },
    { status: "delivered", label: "Delivered", color: "#16A34A" },
    { status: "cancelled", label: "Cancelled", color: "#DC2626" },
    { status: "returned", label: "Returned", color: "#71717A" },
  ];
  const allRangeOrders = store.orders.filter((o) => !isBefore(o.createdAt, start));
  const orderStatusDistribution = statusMeta.map((sm) => ({
    status: sm.label,
    count: allRangeOrders.filter((o) => o.orderStatus === sm.status).length,
    color: sm.color,
  }));

  const topProducts = Array.from(prodMap.entries())
    .map(([id, v]) => {
      const p = parentMap.get(id);
      return {
        id,
        name: p?.name ?? "Product",
        category: catNameMap.get(p?.categorySlug ?? "") ?? p?.categorySlug ?? "Apparel",
        units: v.units,
        revenue: v.revenue,
      };
    })
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 8);

  const custSpendMap = new Map<string, { orders: number; totalSpent: number }>();
  for (const o of currentOrders) {
    const prev = custSpendMap.get(o.userId) ?? { orders: 0, totalSpent: 0 };
    custSpendMap.set(o.userId, {
      orders: prev.orders + 1,
      totalSpent: prev.totalSpent + o.totalAmount,
    });
  }
  const userMap = new Map(store.users.map((u) => [u.id, u]));
  const topCustomers = Array.from(custSpendMap.entries())
    .map(([id, v]) => {
      const u = userMap.get(id);
      const addr = store.addresses.find((a) => a.userId === id);
      return {
        id,
        name: u?.name ?? "Customer",
        city: addr?.city ?? "India",
        orders: v.orders,
        totalSpent: v.totalSpent,
      };
    })
    .sort((a, b) => b.totalSpent - a.totalSpent)
    .slice(0, 8);

  return {
    kpis: {
      revenue,
      prevRevenue,
      orders: currentOrders.length,
      prevOrders: prevOrders.length,
      aov,
      prevAov,
      newCustomers,
      prevNewCustomers,
    },
    timeSeries,
    salesByCategory,
    salesByPaymentMethod,
    orderStatusDistribution,
    topProducts,
    topCustomers,
  };
}

// ==================== COUPONS ====================

export async function getCoupons(): Promise<Coupon[]> {
  await sleep(260);
  return [...store.coupons].sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
  );
}

export async function createCoupon(
  data: Omit<Coupon, "id" | "usageCount" | "createdAt">
): Promise<Coupon> {
  await sleep(320);
  const coupon: Coupon = {
    ...data,
    code: data.code.toUpperCase().trim(),
    id: `coup-${Date.now()}`,
    usageCount: 0,
    createdAt: new Date(),
  };
  store.coupons.unshift(coupon);
  return coupon;
}

export async function updateCoupon(
  id: string,
  data: Partial<Omit<Coupon, "id" | "createdAt">>
): Promise<Coupon> {
  await sleep(280);
  const idx = store.coupons.findIndex((c) => c.id === id);
  if (idx === -1) throw new Error("Coupon not found");
  store.coupons[idx] = {
    ...store.coupons[idx],
    ...data,
    code: data.code ? data.code.toUpperCase().trim() : store.coupons[idx].code,
  };
  return store.coupons[idx];
}

export async function deleteCoupon(id: string): Promise<void> {
  await sleep(280);
  store.coupons = store.coupons.filter((c) => c.id !== id);
}

// ==================== SETTINGS & NOTIFICATIONS ====================

export async function getSettings(): Promise<StoreSettings> {
  await sleep(240);
  return { ...store.settings };
}

export async function updateSettings(
  data: Partial<StoreSettings>
): Promise<StoreSettings> {
  await sleep(320);
  store.settings = { ...store.settings, ...data };
  return { ...store.settings };
}

export async function getNotifications(): Promise<NotificationItem[]> {
  await sleep(200);
  return [...store.notifications];
}

export async function markNotificationRead(id: string): Promise<void> {
  await sleep(120);
  const target = store.notifications.find((n) => n.id === id);
  if (target) target.isRead = true;
}

export async function markAllNotificationsRead(): Promise<void> {
  await sleep(150);
  store.notifications.forEach((n) => {
    n.isRead = true;
  });
}

// ==================== GLOBAL COMMAND SEARCH ====================

export interface GlobalSearchResults {
  products: Array<{ id: string; name: string; subtitle: string; image: string }>;
  orders: Array<{ id: string; customerName: string; amount: number; status: OrderStatus }>;
  customers: Array<{ id: string; name: string; email: string; phone: string }>;
}

export async function globalSearch(query: string): Promise<GlobalSearchResults> {
  await sleep(140);
  const q = query.trim().toLowerCase();
  if (!q) {
    return {
      products: store.parents.slice(0, 3).map((p) => ({
        id: p._id,
        name: p.name,
        subtitle: `${p.categorySlug} · ${p.totalColors.length} colors`,
        image: store.variants.find((v) => v.parent === p._id)?.images[0] ?? "",
      })),
      orders: store.orders.slice(0, 3).map((o) => ({
        id: o.id,
        customerName: store.users.find((u) => u.id === o.userId)?.name ?? "Customer",
        amount: o.totalAmount,
        status: o.orderStatus,
      })),
      customers: store.users.slice(0, 3).map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
      })),
    };
  }

  const products = store.parents
    .filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.categorySlug.toLowerCase().includes(q) ||
        p.parentSlug.toLowerCase().includes(q)
    )
    .slice(0, 5)
    .map((p) => ({
      id: p._id,
      name: p.name,
      subtitle: `${p.categorySlug} · ${p.style}`,
      image: store.variants.find((v) => v.parent === p._id)?.images[0] ?? "",
    }));

  const userMap = new Map(store.users.map((u) => [u.id, u]));
  const orders = store.orders
    .filter((o) => {
      const cust = userMap.get(o.userId);
      return (
        o.id.toLowerCase().includes(q) ||
        (cust?.name.toLowerCase().includes(q) ?? false)
      );
    })
    .slice(0, 5)
    .map((o) => ({
      id: o.id,
      customerName: userMap.get(o.userId)?.name ?? "Customer",
      amount: o.totalAmount,
      status: o.orderStatus,
    }));

  const customers = store.users
    .filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q)
    )
    .slice(0, 5)
    .map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
    }));

  return { products, orders, customers };
}
