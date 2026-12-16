
import axios, {
  type InternalAxiosRequestConfig,
} from "axios";

import { authStorage } from "./auth-storage";
import type { ApiResponse, LoginResponse } from "../types/api";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

const UNAUTHORIZED_EVENT = "orderflow:unauthorized";
const SESSION_REFRESHED_EVENT = "orderflow:session-refreshed";

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

let refreshPromise: Promise<LoginResponse> | null = null;

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15_000,
  withCredentials: true,
});

async function refreshSession(): Promise<LoginResponse> {
  if (!refreshPromise) {
    refreshPromise = axios
      .post<ApiResponse<LoginResponse>>(
        `${API_BASE_URL}/auth/refresh`,
        {},
        {
          withCredentials: true,
          timeout: 15_000,
          headers: {
            "Content-Type": "application/json",
          },
        },
      )
      .then((response) => {
        const session = response.data.data;

        authStorage.setToken(session.accessToken);

        window.dispatchEvent(
          new CustomEvent(SESSION_REFRESHED_EVENT, {
            detail: { user: session.user },
          }),
        );

        return session;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

apiClient.interceptors.request.use((config) => {
  const token = authStorage.getToken();

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError(error) || error.response?.status !== 401) {
      return Promise.reject(error);
    }

    const originalRequest = error.config as
      | RetryableRequestConfig
      | undefined;

    if (!originalRequest || originalRequest._retry) {
      return Promise.reject(error);
    }

    const requestUrl = originalRequest.url ?? "";

    const isAuthRequest =
      requestUrl.includes("/auth/login") ||
      requestUrl.includes("/auth/register") ||
      requestUrl.includes("/auth/refresh") ||
      requestUrl.includes("/auth/logout");

    if (isAuthRequest) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      const session = await refreshSession();

      originalRequest.headers.Authorization =
        `Bearer ${session.accessToken}`;

      return apiClient(originalRequest);
    } catch (refreshError) {
      authStorage.clearToken();
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));

      return Promise.reject(refreshError);
    }
  },
);
