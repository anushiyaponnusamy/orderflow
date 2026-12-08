import { describe, expect, it, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";

import { authorize } from "../../src/middleware/authorize.middleware.js";
import { UserRole } from "../../generated/prisma/client.js";
import type { AuthTokenPayload } from "../../src/modules/auth/auth.types.js";

describe("authorize middleware", () => {
  const userId = "550e8400-e29b-41d4-a716-446655440000";

  function createRequest(user?: AuthTokenPayload): Request {
    return {
      user,
    } as Request;
  }

  it("should reject unauthenticated users", () => {
    const req = createRequest();
    const next = vi.fn() as NextFunction;

    authorize(UserRole.ADMIN)(req, {} as Response, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 401,
        message: "Authentication is required",
      }),
    );
  });

  it("should reject customers accessing admin operations", () => {
    const req = createRequest({
      userId,
      role: UserRole.CUSTOMER,
    });

    const next = vi.fn() as NextFunction;

    authorize(UserRole.ADMIN)(req, {} as Response, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 403,
        message: "You do not have permission to perform this action",
      }),
    );
  });

  it("should allow admins to access admin operations", () => {
    const req = createRequest({
      userId,
      role: UserRole.ADMIN,
    });

    const next = vi.fn() as NextFunction;

    authorize(UserRole.ADMIN)(req, {} as Response, next);

    expect(next).toHaveBeenCalledOnce();
    expect(next).toHaveBeenCalledWith();
  });

  it("should allow customers when customer role is permitted", () => {
    const req = createRequest({
      userId,
      role: UserRole.CUSTOMER,
    });

    const next = vi.fn() as NextFunction;

    authorize(UserRole.CUSTOMER, UserRole.ADMIN)(
      req,
      {} as Response,
      next,
    );

    expect(next).toHaveBeenCalledOnce();
    expect(next).toHaveBeenCalledWith();
  });
});