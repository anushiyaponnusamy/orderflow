import { apiClient } from "../../lib/api-client";
import type {
  AddCartItemRequest,
  ApiResponse,
  Cart,
  UpdateCartItemRequest,
} from "../../types/api";

export const cartApi = {
  async getCart(): Promise<Cart> {
    const response = await apiClient.get<ApiResponse<Cart>>("/cart");

    return response.data.data;
  },

  async addItem(input: AddCartItemRequest): Promise<Cart> {
    const response = await apiClient.post<ApiResponse<Cart>>(
      "/cart/items",
      input,
    );

    return response.data.data;
  },

  async updateItem(
    productId: string,
    input: UpdateCartItemRequest,
  ): Promise<Cart> {
    const response = await apiClient.patch<ApiResponse<Cart>>(
      `/cart/items/${productId}`,
      input,
    );

    return response.data.data;
  },

  async removeItem(productId: string): Promise<Cart> {
    const response = await apiClient.delete<ApiResponse<Cart>>(
      `/cart/items/${productId}`,
    );

    return response.data.data;
  },

  async clearCart(): Promise<Cart> {
    const response = await apiClient.delete<ApiResponse<Cart>>("/cart");

    return response.data.data;
  },
};