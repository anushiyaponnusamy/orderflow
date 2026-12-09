import type { UserRole } from "../../../generated/prisma/client.js";

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthTokenPayload {
  userId: string;
  role: UserRole;
}
