export type ProductStatus = "published" | "draft" | "archived";
export type GenderType = "mens" | "womens" | "unisex";
export type ApparelType = "Topwear" | "Bottomwear";
export type ApparelSize = "S" | "M" | "L" | "XL" | "XXL";

export interface ParentType {
  _id: string;
  name: string;
  description: string;
  parentSlug: string;
  categorySlug: string;
  gender: GenderType;
  type: ApparelType;
  style: string;
  totalColors: { colorName: string; hex: string; productSlug: string }[];
  isFeatured: boolean;
  status: ProductStatus;
  createdAt: Date;
}

export interface StockEntry {
  size: ApparelSize | string;
  stock: number;
}

export interface ProductType {
  _id: string;
  parent: string;
  name: string;
  slug: string;
  color: string;
  colorName: string;
  basePrice: number;
  salePrice: number;
  discount: number;
  images: string[];
  sizes: string[];
  stock: StockEntry[];
  isFreeDelivery: boolean;
}

export interface ProductGroupWithVariants {
  parent: ParentType;
  variants: ProductType[];
}

export interface User {
  id: string;
  name: string;
  phone: string;
  email: string;
  isVerified: boolean;
  verifiedTime: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type AddressType = "home" | "work" | "other";

export interface Address {
  id: string;
  userId: string;
  fullName: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  phone: string;
  type: AddressType;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type OrderStatus =
  | "placed"
  | "packed"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "returned";

export type PaymentMethod = "cod" | "upi" | "card" | "netbanking";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";

export interface Orders {
  id: string;
  userId: string;
  totalAmount: number;
  subtotal: number;
  deliveryFee: number;
  discountAmount: number;
  orderStatus: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  shippingAddressId: string;
  billingAddressId: string | null;
  trackingNumber?: string;
  internalNotes: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  variantId: string | null;
  productName: string;
  colorName: string;
  size: string;
  image: string;
  quantity: number;
  price: number;
  createdAt: Date;
}

export interface Favorite {
  id: string;
  userId: string;
  productId: string;
  createdAt: Date;
}

export type CategoryStatus = "active" | "inactive";

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  status: CategoryStatus;
  createdAt: Date;
}

export type CouponType = "percent" | "flat";

export interface Coupon {
  id: string;
  code: string;
  description: string;
  type: CouponType;
  value: number;
  minOrderAmount: number;
  maxDiscountAmount: number | null;
  usageCount: number;
  usageLimit: number;
  validFrom: Date;
  validUntil: Date;
  isActive: boolean;
  createdAt: Date;
}

export interface OrderStatusHistory {
  id: string;
  orderId: string;
  status: OrderStatus;
  note: string;
  createdAt: Date;
}

export type AdminRole = "super_admin" | "manager" | "staff";

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  avatar?: string;
}

export interface NotificationItem {
  id: string;
  type: "order" | "low_stock" | "system";
  title: string;
  description: string;
  href: string;
  isRead: boolean;
  createdAt: Date;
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

export type DateRangePreset = "today" | "7d" | "30d" | "12m";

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

export interface CustomerSummary extends User {
  totalOrders: number;
  totalSpent: number;
  lastOrderDate: Date | null;
  city: string;
}

export interface OrderSummary extends Orders {
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  itemsCount: number;
}

export interface OrderDetailData {
  order: Orders;
  customer: User;
  shippingAddress: Address;
  billingAddress: Address | null;
  items: OrderItem[];
  history: OrderStatusHistory[];
}

export interface CustomerDetailData {
  customer: User;
  addresses: Address[];
  orders: OrderSummary[];
  favorites: { favorite: Favorite; parent: ParentType; variant: ProductType }[];
  stats: {
    totalOrders: number;
    lifetimeValue: number;
    avgOrderValue: number;
  };
}
