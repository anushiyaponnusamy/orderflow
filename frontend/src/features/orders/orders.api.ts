import { apiClient } from "../../lib/api-client";
import type {
  ApiResponse,
  CreateRazorpayOrderResponse,
  Order,
  OrderListResponse,
  OrderTracking,
  PaymentAttempt,
  VerifyRazorpayPaymentRequest,
} from "../../types/api";

export const ordersApi = {
  async placeOrder(idempotencyKey: string): Promise<Order> {
    const response = await apiClient.post<ApiResponse<Order>>(
      "/orders",
      {},
      {
        headers: {
          "Idempotency-Key": idempotencyKey,
        },
      },
    );

    return response.data.data;
  },

  async getOrder(orderId: string): Promise<Order> {
    const response = await apiClient.get<ApiResponse<Order>>(`/orders/${orderId}`);

    return response.data.data;
  },

  async getOrders(page = 1, limit = 10): Promise<OrderListResponse> {
    const response = await apiClient.get<
      ApiResponse<Order[]> & {
        pagination: OrderListResponse["pagination"];
      }
    >("/orders", {
      params: { page, limit },
    });

    return {
      orders: response.data.data,
      pagination: response.data.pagination,
    };
  },

  async getOrderTracking(orderId: string): Promise<OrderTracking> {
    const response = await apiClient.get<ApiResponse<OrderTracking>>(
      `/orders/${orderId}/tracking`,
    );

    return response.data.data;
  },

  async cancelOrder(orderId: string): Promise<Order> {
    const response = await apiClient.patch<ApiResponse<Order>>(
      `/orders/${orderId}/cancel`,
    );

    return response.data.data;
  },

  async createRazorpayOrder(
    orderId: string,
    idempotencyKey: string,
  ): Promise<CreateRazorpayOrderResponse> {
    const response = await apiClient.post<ApiResponse<CreateRazorpayOrderResponse>>(
      `/payments/${orderId}/razorpay-order`,
      {},
      {
        headers: {
          "Idempotency-Key": idempotencyKey,
        },
      },
    );

    return response.data.data;
  },

  async verifyRazorpayPayment(
    orderId: string,
    payment: VerifyRazorpayPaymentRequest,
  ): Promise<PaymentAttempt> {
    const response = await apiClient.post<ApiResponse<PaymentAttempt>>(
      `/payments/${orderId}/verify`,
      payment,
    );

    return response.data.data;
  },

  async getPaymentAttempts(orderId: string): Promise<PaymentAttempt[]> {
    const response = await apiClient.get<ApiResponse<PaymentAttempt[]>>(
      `/payments/${orderId}/payments`,
    );

    return response.data.data;
  },
};
