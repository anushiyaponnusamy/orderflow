const ACCESS_TOKEN_KEY = "orderflow_access_token";

export const authStorage = {
  getToken(): string | null {
    return sessionStorage.getItem(ACCESS_TOKEN_KEY);
  },

  setToken(token: string): void {
    sessionStorage.setItem(ACCESS_TOKEN_KEY, token);
  },

  clearToken(): void {
    sessionStorage.removeItem(ACCESS_TOKEN_KEY);
  },
};
