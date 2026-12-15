import { createContext } from "react";

import type { LoginResponse, User } from "../../types/api";

export interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  login: (response: LoginResponse) => void;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | undefined>(
  undefined,
);
