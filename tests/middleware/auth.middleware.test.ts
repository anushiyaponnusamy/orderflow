import { describe, expect, it, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

import { authenticate } from "../../src/middleware/auth.middleware.js";
import { UserRole } from "../../generated/prisma/client.js";
import { env } from "../../src/config/env.js";

describe("authenticate middleware", () => {
  const userId = "550e8400-e29b-41d4-a716-446655440000";

  function createRequest(token?: string): Request {
    const req = {
      headers: token
        ? { authorization: `Bearer ${token}` }
        : {},
    } as Request;

    return req;
  }

  function createToken(
    payload: Record<string, unknown> = {
      userId,
      role: UserRole.CUSTOMER,
    },
    expiresIn: jwt.SignOptions["expiresIn"] = "15m",
  ) {
    return jwt.sign(payload, env.JWT_SECRET, { expiresIn });
  }

  it("should reject requests without an authorization token", () => {
    const req = createRequest();
    const next = vi.fn() as NextFunction;

    authenticate(req, {} as Response, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 401,
        message: "Authentication token is required",
      }),
    );
  });

  it("should reject an invalid token", () => {
    const req = createRequest("invalid-token");
    const next = vi.fn() as NextFunction;

    authenticate(req, {} as Response, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 401,
        message: "Invalid or expired authentication token",
      }),
    );
  });

  it("should reject an expired token", () => {
    const expiredToken = createToken(undefined, "-1s");
    const req = createRequest(expiredToken);
    const next = vi.fn() as NextFunction;

    authenticate(req, {} as Response, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 401,
        message: "Invalid or expired authentication token",
      }),
    );
  });

  it("should reject a token with an invalid role", () => {
    const token = createToken({
      userId,
      role: "SUPER_ADMIN",
    });

    const req = createRequest(token);
    const next = vi.fn() as NextFunction;

    authenticate(req, {} as Response, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 401,
        message: "Invalid authentication token",
      }),
    );
  });

  it("should attach authenticated user information to the request", () => {
    const token = createToken();
    const req = createRequest(token);
    const next = vi.fn() as NextFunction;

    authenticate(req, {} as Response, next);

    expect(req.user).toEqual({
      userId,
      role: UserRole.CUSTOMER,
    });

    expect(next).toHaveBeenCalledOnce();
    expect(next).toHaveBeenCalledWith();
  });
});