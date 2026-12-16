import { useEffect, useState, type ReactNode } from "react";

import { authStorage } from "../../lib/auth-storage";
import { authApi } from "./auth.api";
import type { LoginResponse, User } from "../../types/api";
import { AuthContext } from "./auth-context";

const USER_KEY = "orderflow_user";
const UNAUTHORIZED_EVENT = "orderflow:unauthorized";
const SESSION_REFRESHED_EVENT = "orderflow:session-refreshed";

let bootstrapPromise: Promise<LoginResponse> | null = null;

interface AuthProviderProps {
  children: ReactNode;
}

function getStoredUser(): User | null {
  try {
    const storedUser = sessionStorage.getItem(USER_KEY);
    return storedUser ? (JSON.parse(storedUser) as User) : null;
  } catch {
    sessionStorage.removeItem(USER_KEY);
    authStorage.clearToken();
    return null;
  }
}

function saveUser(user: User): void {
  sessionStorage.setItem(USER_KEY, JSON.stringify(user));
}

function clearSession(): void {
  authStorage.clearToken();
  sessionStorage.removeItem(USER_KEY);
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(getStoredUser);
  const [isLoading, setIsLoading] = useState(true);

  function login(response: LoginResponse): void {
    authStorage.setToken(response.accessToken);
    saveUser(response.user);
    setUser(response.user);
    setIsLoading(false);
  }

  async function logout(): Promise<void> {
    try {
      await authApi.logout();
    } catch {
      // Always clear the local session, even if the API request fails.
    } finally {
      clearSession();
      setUser(null);
      setIsLoading(false);
    }
  }

  useEffect(() => {
    let isMounted = true;

    function handleUnauthorized(): void {
      clearSession();
      setUser(null);
      setIsLoading(false);
    }

    function handleSessionRefreshed(event: Event): void {
      const customEvent = event as CustomEvent<{ user: User }>;
      const refreshedUser = customEvent.detail?.user;

      if (!refreshedUser) return;

      saveUser(refreshedUser);
      setUser(refreshedUser);
    }

    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    window.addEventListener(
      SESSION_REFRESHED_EVENT,
      handleSessionRefreshed,
    );

    if (!bootstrapPromise) {
      bootstrapPromise = authApi.refresh().finally(() => {
        bootstrapPromise = null;
      });
    }

    bootstrapPromise
      .then((response) => {
        if (!isMounted) return;

        authStorage.setToken(response.accessToken);
        saveUser(response.user);
        setUser(response.user);
      })
      .catch(() => {
        if (!isMounted) return;

        clearSession();
        setUser(null);
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
      window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
      window.removeEventListener(
        SESSION_REFRESHED_EVENT,
        handleSessionRefreshed,
      );
    };
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user && authStorage.getToken()),
        isLoading,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}