export interface Address {
  id: string;
  userId: string;
  fullName: string | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  pincode: string;
  country: string;
  phone: string;
  type: unknown;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CartItem {
  id: string;
  userId: string;
  productId: string;
  variantId: string;
  quantity: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Favorite {
  id: string;
  userId: string;
  productId: string;
  createdAt: Date;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  variantId: string | null;
  productName: string;
  quantity: number;
  price: number | string;
  createdAt: Date;
}

export interface Orders {
  id: string;
  userId: string;
  totalAmount: number | string;
  orderStatus: unknown;
  paymentMethod: unknown;
  paymentStatus: unknown;
  shippingAddressId: string;
  billingAddressId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface User {
  id: string;
  name: string;
  phone: string;
  email: string;
  passwordHash: string;
  isVerified: boolean;
  verifiedTime: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
