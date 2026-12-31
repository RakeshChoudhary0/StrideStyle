export type Brand = "MunkAndMurphy" | "CheatXCode";
export type ProductStatus = "published" | "draft" | "archived";
export type GenderType = "mens" | "womens" | "unisex";
export type ApparelType = "Topwear" | "Bottomwear" | "Footwear" | "Accessories";
export type CategoryStatus = "active" | "inactive";

export interface StockEntry {
  size: string;
  stock: number;
}

export interface ColorSummary {
  colorName: string;
  hex: string;
  productSlug: string;
}

export interface Variant {
  _id: string;
  parent: string;
  name: string;
  slug: string;
  sku: string;
  color: string;
  colorName: string;
  basePrice: number;
  salePrice: number;
  discount: number;
  images: string[];
  sizes: string[];
  stock: StockEntry[];
  isFreeDelivery: boolean;
  isActive: boolean;
}

export interface ProductGroup {
  _id: string;
  name: string;
  description: string;
  parentSlug: string;
  categorySlug: string;
  brand: Brand;
  gender: GenderType;
  type: ApparelType;
  style: string;
  tags: string[];
  isFeatured: boolean;
  status: ProductStatus;
  totalColors: ColorSummary[];
  variants: Variant[];
  createdAt: string;
  updatedAt: string;
}

export interface StoreProduct extends Variant {
  productId: string;
  parentId: string;
  productName: string;
  parentSlug: string;
  brand: Brand;
  categorySlug: string;
  gender: GenderType;
  type: ApparelType;
  style: string;
  description: string;
  isFeatured: boolean;
  totalColors: ColorSummary[];
}

export interface StoreProductDetail {
  product: StoreProduct;
  siblings: StoreProduct[];
  related: StoreProduct[];
}

export interface BrandExperience {
  name: string;
  slug: string;
  tagline: string;
  description: string;
  focus: string[];
  accent: string;
  heroImage: string;
}

export interface Category {
  id: string;
  _id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  brand: Brand | null;
  status: CategoryStatus;
  sortOrder: number;
  productCount: number;
  createdAt: string;
  updatedAt: string;
}

export type CouponType = "percent" | "flat";

export interface Coupon {
  id: string;
  _id: string;
  code: string;
  description: string;
  type: CouponType;
  value: number;
  minOrderAmount: number;
  maxDiscountAmount: number | null;
  usageCount: number;
  usageLimit: number;
  validFrom: string;
  validUntil: string;
  isActive: boolean;
  createdAt: string;
}

export type OrderStatus = "placed" | "packed" | "shipped" | "delivered" | "cancelled" | "returned";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
export type PaymentMethod = "cod" | "upi" | "card" | "netbanking" | "razorpay" | "stripe";

export interface Address {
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
  type: "home" | "work" | "other";
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export type AddressInput = Omit<Address, "id" | "userId" | "createdAt" | "updatedAt" | "addressLine2"> & {
  addressLine2?: string;
};

export interface Order {
  id: string;
  orderNumber: string;
  userId: string | null;
  totalAmount: number;
  subtotal: number;
  deliveryFee: number;
  discountAmount: number;
  couponCode: string | null;
  orderStatus: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  shippingAddressId: string | null;
  billingAddressId: string | null;
  shippingAddress: Address | Record<string, unknown>;
  billingAddress: Address | Record<string, unknown> | null;
  trackingNumber: string | null;
  internalNotes: string[];
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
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

export interface OrderHistory {
  id: string;
  orderId: string;
  status: OrderStatus;
  note: string;
  createdAt: string;
}

export interface OrderSummary extends Order {
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  itemsCount: number;
}

export interface OrderDetailData {
  order: Order;
  customer: User | null;
  shippingAddress: Address | Record<string, unknown>;
  billingAddress: Address | Record<string, unknown> | null;
  items: OrderItem[];
  history: OrderHistory[];
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  isVerified: boolean;
  verifiedTime: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerSummary extends User {
  totalOrders: number;
  totalSpent: number;
  lastOrderDate: string | null;
  city: string;
}

export interface CustomerDetailData {
  customer: User;
  addresses: Address[];
  orders: OrderSummary[];
  favorites: Array<{
    favorite: { id: string; userId: string; productId: string; createdAt: string };
    parent: ProductGroup;
    variant: Variant;
  }>;
  stats: { totalOrders: number; lifetimeValue: number; avgOrderValue: number };
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: "super_admin" | "manager" | "staff";
}

export interface StoreSettings {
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

export interface PublicSettings {
  storeName: string;
  storeTagline: string;
  contactEmail: string;
  contactPhone: string;
  freeDeliveryThreshold: number;
  flatShippingFee: number;
  estimatedDeliveryDays: string;
  enableCOD: boolean;
  enableUPI: boolean;
  enableCard: boolean;
  enableNetBanking: boolean;
}

export interface InventoryRow {
  sku: string;
  parentId: string;
  variantId: string;
  productName: string;
  colorName: string;
  colorHex: string;
  size: string;
  image: string;
  categorySlug: string;
  salePrice: number;
  stock: number;
  stockValue: number;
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

export interface CartItem {
  variantId: string;
  productId: string;
  slug: string;
  sku: string;
  productName: string;
  colorName: string;
  color: string;
  size: string;
  price: number;
  image: string;
  quantity: number;
}

export interface PricedCartItem extends CartItem {
  lineTotal: number;
  isFreeDelivery: boolean;
}

export interface QuoteResult {
  items: PricedCartItem[];
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  totalAmount: number;
  coupon: { code: string; applied: boolean; discount: number; message?: string } | null;
  paymentMethods: { cod: boolean; upi: boolean; card: boolean; netbanking: boolean };
}

export type DateRangePreset = "today" | "7d" | "30d" | "12m";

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
  topProducts: Array<{ id: string; name: string; category: string; units: number; revenue: number }>;
  topCustomers: Array<{ id: string; name: string; city: string; orders: number; totalSpent: number }>;
}

export interface SignedUpload {
  driver: "r2" | "cloudinary";
  uploadUrl: string;
  method: "PUT" | "POST";
  publicUrl: string;
  key: string;
  headers?: Record<string, string>;
  fields?: Record<string, string>;
  expiresIn: number;
}

export interface CustomerSession {
  accessToken: string;
  refreshToken: string;
  user: { id: string; email: string; name: string; phone: string; isVerified: boolean };
}

export interface ProductSavePayload {
  name: string;
  description: string;
  parentSlug: string;
  categorySlug: string;
  brand: Brand;
  gender: GenderType;
  type: ApparelType;
  style: string;
  isFeatured: boolean;
  status: ProductStatus;
  tags: string[];
  variants: Array<{
    _id?: string;
    color: string;
    colorName: string;
    basePrice: number;
    discount: number;
    images: string[];
    stock: StockEntry[];
    isFreeDelivery: boolean;
  }>;
}
