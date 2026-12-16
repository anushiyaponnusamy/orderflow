import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import { AuthService } from "../../../src/modules/auth/auth.service.js";
import type { UserRepository } from "../../../src/modules/users/user.repository.js";
import type { RefreshSessionRepository } from "../../../src/modules/auth/refresh-session.repository.js";
import { UserRole } from "../../../generated/prisma/client.js";

describe("AuthService", () => {
  const userId = "550e8400-e29b-41d4-a716-446655440000";
  const email = "customer@example.com";
  const password = "Password@123";
  const refreshToken = "test-refresh-token";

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

  const mockRefreshSessionRepository = {
    create: vi.fn(),
    findByTokenHash: vi.fn(),
    rotate: vi.fn(),
    revokeFamily: vi.fn(),
    revokeByTokenHash: vi.fn(),
  };

  const authService = new AuthService(
    mockRepository as unknown as UserRepository,
    mockRefreshSessionRepository as unknown as RefreshSessionRepository,
  );

  function createMockSession(overrides: Record<string, unknown> = {}) {
    return {
      id: "session-id",
      userId,
      tokenHash: createHash("sha256").update(refreshToken).digest("hex"),
      familyId: "family-id",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      createdAt: new Date(),
      revokedAt: null,
      replacedByTokenId: null,
      user: mockUser,
      ...overrides,
    };
  }

  beforeEach(async () => {
    vi.clearAllMocks();

    mockUser.passwordHash = await bcrypt.hash(password, 12);

    mockRefreshSessionRepository.create.mockResolvedValue({});
    mockRefreshSessionRepository.findByTokenHash.mockResolvedValue(null);
    mockRefreshSessionRepository.rotate.mockResolvedValue(true);
    mockRefreshSessionRepository.revokeFamily.mockResolvedValue(undefined);
    mockRefreshSessionRepository.revokeByTokenHash.mockResolvedValue(undefined);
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

      await expect(authService.register(email, password)).rejects.toMatchObject({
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
      expect(result.refreshToken).toBeDefined();

      expect(mockRefreshSessionRepository.create).toHaveBeenCalledOnce();

      const sessionData = mockRefreshSessionRepository.create.mock.calls[0][0];

      expect(sessionData.userId).toBe(userId);
      expect(sessionData.tokenHash).toBeDefined();
      expect(sessionData.tokenHash).not.toBe(result.refreshToken);
      expect(sessionData.familyId).toBeDefined();
      expect(sessionData.expiresAt).toBeInstanceOf(Date);

      const decoded = jwt.verify(result.accessToken, process.env["JWT_SECRET"]!);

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

      expect(mockRefreshSessionRepository.create).not.toHaveBeenCalled();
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

      expect(mockRefreshSessionRepository.create).not.toHaveBeenCalled();
    });
  });

  describe("refresh", () => {
    it("should reject a missing refresh token", async () => {
      await expect(authService.refresh(undefined)).rejects.toMatchObject({
        statusCode: 401,
        message: "Refresh token is required",
      });

      expect(mockRefreshSessionRepository.findByTokenHash).not.toHaveBeenCalled();
    });

    it("should reject an unknown refresh token", async () => {
      mockRefreshSessionRepository.findByTokenHash.mockResolvedValue(null);

      await expect(authService.refresh(refreshToken)).rejects.toMatchObject({
        statusCode: 401,
        message: "Invalid refresh token",
      });

      expect(mockRefreshSessionRepository.rotate).not.toHaveBeenCalled();
    });

    it("should rotate a valid refresh token successfully", async () => {
      const session = createMockSession();

      mockRefreshSessionRepository.findByTokenHash.mockResolvedValue(session);
      mockRefreshSessionRepository.rotate.mockResolvedValue(true);

      const result = await authService.refresh(refreshToken);

      expect(result.user.email).toBe(email);
      expect(result.user).not.toHaveProperty("passwordHash");
      expect(result.accessToken).toBeDefined();
      expect(result.refreshToken).toBeDefined();
      expect(result.refreshToken).not.toBe(refreshToken);

      expect(mockRefreshSessionRepository.findByTokenHash).toHaveBeenCalledWith(
        session.tokenHash,
      );
      expect(mockRefreshSessionRepository.rotate).toHaveBeenCalledOnce();

      const rotationData = mockRefreshSessionRepository.rotate.mock.calls[0][0];

      expect(rotationData.currentSessionId).toBe(session.id);
      expect(rotationData.currentTokenHash).toBe(session.tokenHash);
      expect(rotationData.replacement.userId).toBe(userId);
      expect(rotationData.replacement.familyId).toBe(session.familyId);
      expect(rotationData.replacement.tokenHash).toBe(
        createHash("sha256").update(result.refreshToken).digest("hex"),
      );
      expect(rotationData.replacement.tokenHash).not.toBe(result.refreshToken);
      expect(rotationData.replacement.expiresAt).toBeInstanceOf(Date);

      expect(mockRefreshSessionRepository.revokeFamily).not.toHaveBeenCalled();
    });

    it("should reject an expired refresh token and revoke it", async () => {
      const session = createMockSession({
        expiresAt: new Date(Date.now() - 60 * 1000),
      });

      mockRefreshSessionRepository.findByTokenHash.mockResolvedValue(session);

      await expect(authService.refresh(refreshToken)).rejects.toMatchObject({
        statusCode: 401,
        message: "Refresh token has expired",
      });

      expect(mockRefreshSessionRepository.revokeByTokenHash).toHaveBeenCalledWith(
        session.tokenHash,
      );
      expect(mockRefreshSessionRepository.rotate).not.toHaveBeenCalled();
    });

    it("should revoke the token family when a revoked token is reused", async () => {
      const session = createMockSession({
        revokedAt: new Date(),
      });

      mockRefreshSessionRepository.findByTokenHash.mockResolvedValue(session);

      await expect(authService.refresh(refreshToken)).rejects.toMatchObject({
        statusCode: 401,
        message: "Refresh token reuse detected. Please sign in again.",
      });

      expect(mockRefreshSessionRepository.revokeFamily).toHaveBeenCalledWith(
        session.familyId,
      );
      expect(mockRefreshSessionRepository.rotate).not.toHaveBeenCalled();
    });

    it("should revoke the token family when rotation fails", async () => {
      const session = createMockSession();

      mockRefreshSessionRepository.findByTokenHash.mockResolvedValue(session);
      mockRefreshSessionRepository.rotate.mockResolvedValue(false);

      await expect(authService.refresh(refreshToken)).rejects.toMatchObject({
        statusCode: 401,
        message: "Refresh session is no longer valid. Please sign in again.",
      });

      expect(mockRefreshSessionRepository.revokeFamily).toHaveBeenCalledWith(
        session.familyId,
      );
    });
  });

  describe("logout", () => {
    it("should do nothing when no refresh token is provided", async () => {
      await expect(authService.logout(undefined)).resolves.toBeUndefined();

      expect(mockRefreshSessionRepository.findByTokenHash).not.toHaveBeenCalled();
      expect(mockRefreshSessionRepository.revokeFamily).not.toHaveBeenCalled();
    });

    it("should revoke the refresh token family", async () => {
      const session = createMockSession();

      mockRefreshSessionRepository.findByTokenHash.mockResolvedValue(session);

      await expect(authService.logout(refreshToken)).resolves.toBeUndefined();

      expect(mockRefreshSessionRepository.findByTokenHash).toHaveBeenCalledWith(
        session.tokenHash,
      );
      expect(mockRefreshSessionRepository.revokeFamily).toHaveBeenCalledWith(
        session.familyId,
      );
    });

    it("should not revoke a family when the refresh token is unknown", async () => {
      mockRefreshSessionRepository.findByTokenHash.mockResolvedValue(null);

      await expect(authService.logout(refreshToken)).resolves.toBeUndefined();

      expect(mockRefreshSessionRepository.revokeFamily).not.toHaveBeenCalled();
    });
  });
});
