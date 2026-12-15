
import { apiClient } from "../../lib/api-client";
import type {
  ApiResponse,
  ProductListResponse,
} from "../../types/api";

export interface GetProductsParams {
  page?: number;
  limit?: number;
}

export const productsApi = {
  async getProducts(
    params: GetProductsParams = {},
  ): Promise<ProductListResponse> {
    const response = await apiClient.get<
      ApiResponse<ProductListResponse>
    >("/products", {
      params: {
        page: params.page ?? 1,
        limit: params.limit ?? 12,
      },
    });

    return response.data.data;
  },
};
