
import {
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { authStorage } from "../../lib/auth-storage";
import type { LoginResponse, User } from "../../types/api";
import { AuthContext } from "./auth-context";

const USER_KEY = "orderflow_user";
const UNAUTHORIZED_EVENT = "orderflow:unauthorized";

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

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(getStoredUser);

  function login(response: LoginResponse) {
    authStorage.setToken(response.accessToken);
    sessionStorage.setItem(USER_KEY, JSON.stringify(response.user));
    setUser(response.user);
  }

  function logout() {
    authStorage.clearToken();
    sessionStorage.removeItem(USER_KEY);
    setUser(null);
  }

  useEffect(() => {
    function handleUnauthorized() {
      authStorage.clearToken();
      sessionStorage.removeItem(USER_KEY);
      setUser(null);
    }

    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);

    return () => {
      window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    };
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user && authStorage.getToken()),
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
