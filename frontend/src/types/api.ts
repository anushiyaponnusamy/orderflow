export type UserRole = "CUSTOMER" | "ADMIN";

export type OrderStatus =
  "PENDING" | "CONFIRMED" | "PROCESSING" | "SHIPPED" | "DELIVERED" | "CANCELLED";

export interface User {
  id: string;
  email: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  priceInPaise: number;
  stockQuantity: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  id: string;
  cartId: string;
  productId: string;
  quantity: number;
  createdAt: string;
  updatedAt: string;
  product: Product;
}

export interface Cart {
  id: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
  items: CartItem[];
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string | null;
  productName: string;
  priceInPaise: number;
  quantity: number;
  lineTotalInPaise: number;
  createdAt: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  status: OrderStatus;
  subtotalInPaise: number;
  totalInPaise: number;
  createdAt: string;
  updatedAt: string;
  estimatedDeliveryStartAt: string | null;
  estimatedDeliveryEndAt: string | null;
  items: OrderItem[];
  user?: {
    email: string;
  };
}

export interface OrderTracking {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  createdAt: string;
  statusHistory: {
    status: OrderStatus;
    note: string | null;
    createdAt: string;
  }[];
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResult<T> {
  items: T[];
  pagination: Pagination;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  errors?: unknown;
  requestId?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: User;
  accessToken: string;
}

export interface ProductListResponse {
  products: Product[];
  pagination: Pagination;
}

export interface OrderListResponse {
  orders: Order[];
  pagination: Pagination;
}

export interface CreateProductRequest {
  name: string;
  slug: string;
  description?: string;
  priceInPaise: number;
  stockQuantity: number;
}

export interface UpdateProductRequest {
  name?: string;
  slug?: string;
  description?: string;
  priceInPaise?: number;
  stockQuantity?: number;
}

export interface AddCartItemRequest {
  productId: string;
  quantity: number;
}

export interface UpdateCartItemRequest {
  quantity: number;
}
export type PaymentStatus = "PENDING" | "SUCCEEDED" | "FAILED";

export interface CreateRazorpayOrderResponse {
  keyId: string;
  razorpayOrderId: string;
  amount: number;
  currency: string;
}

export interface VerifyRazorpayPaymentRequest {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface PaymentAttempt {
  id: string;
  orderId: string;
  idempotencyKey: string;
  status: PaymentStatus;
  amountInPaise: number;
  providerReference: string | null;
  failureReason: string | null;
  createdAt: string;
}
