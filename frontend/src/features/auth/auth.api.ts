
import type {
  ApiResponse,
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  User,
} from "../../types/api";

import { apiClient } from "../../lib/api-client";

export const authApi = {
  async register(payload: RegisterRequest): Promise<User> {
    const response = await apiClient.post<ApiResponse<User>>(
      "/auth/register",
      payload,
    );

    return response.data.data;
  },

  async login(payload: LoginRequest): Promise<LoginResponse> {
    const response = await apiClient.post<ApiResponse<LoginResponse>>(
      "/auth/login",
      payload,
    );

    return response.data.data;
  },

  async refresh(): Promise<LoginResponse> {
    const response = await apiClient.post<ApiResponse<LoginResponse>>(
      "/auth/refresh",
    );

    return response.data.data;
  },

  async logout(): Promise<void> {
    await apiClient.post("/auth/logout");
  },
};
