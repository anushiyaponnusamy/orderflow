import { beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import { AuthService } from "../../../src/modules/auth/auth.service.js";
import type { UserRepository } from "../../../src/modules/users/user.repository.js";
import { UserRole } from "../../../generated/prisma/client.js";

describe("AuthService", () => {
  const userId = "550e8400-e29b-41d4-a716-446655440000";
  const email = "customer@example.com";
  const password = "Password@123";

  const mockUser = {
    id: userId,
    email,
    passwordHash: "",
    role: UserRole.CUSTOMER,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockRepository = {
    findByEmail: vi.fn(),
    createUser: vi.fn(),
  };

  const authService = new AuthService(
    mockRepository as unknown as UserRepository,
  );

  beforeEach(async () => {
    vi.clearAllMocks();

    mockUser.passwordHash = await bcrypt.hash(password, 12);
  });

  describe("register", () => {
    it("should register a new user successfully", async () => {
      mockRepository.findByEmail.mockResolvedValue(null);
      mockRepository.createUser.mockImplementation(async ({ email, passwordHash }) => ({
        ...mockUser,
        email,
        passwordHash,
      }));

      const result = await authService.register(email, password);

      expect(result.email).toBe(email);
      expect(result).not.toHaveProperty("passwordHash");

      expect(mockRepository.findByEmail).toHaveBeenCalledWith(email);
      expect(mockRepository.createUser).toHaveBeenCalledOnce();

      const createData = mockRepository.createUser.mock.calls[0][0];

      expect(await bcrypt.compare(password, createData.passwordHash)).toBe(true);
    });

    it("should reject an already registered email", async () => {
      mockRepository.findByEmail.mockResolvedValue(mockUser);

      await expect(
        authService.register(email, password),
      ).rejects.toMatchObject({
        statusCode: 409,
        message: "Email is already registered",
      });

      expect(mockRepository.createUser).not.toHaveBeenCalled();
    });
  });

  describe("login", () => {
    it("should login successfully with valid credentials", async () => {
      mockRepository.findByEmail.mockResolvedValue(mockUser);

      const result = await authService.login({
        email,
        password,
      });

      expect(result.user.email).toBe(email);
      expect(result.user).not.toHaveProperty("passwordHash");
      expect(result.accessToken).toBeDefined();

      const decoded = jwt.verify(
        result.accessToken,
        process.env["JWT_SECRET"]!,
      );

      expect(decoded).toMatchObject({
        userId,
        role: UserRole.CUSTOMER,
      });
    });

    it("should reject an incorrect password", async () => {
      mockRepository.findByEmail.mockResolvedValue(mockUser);

      await expect(
        authService.login({
          email,
          password: "WrongPassword@123",
        }),
      ).rejects.toMatchObject({
        statusCode: 401,
        message: "Invalid email or password",
      });
    });

    it("should reject an email that does not exist", async () => {
      mockRepository.findByEmail.mockResolvedValue(null);

      await expect(
        authService.login({
          email: "unknown@example.com",
          password,
        }),
      ).rejects.toMatchObject({
        statusCode: 401,
        message: "Invalid email or password",
      });
    });
  });
});