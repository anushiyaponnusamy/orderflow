import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";

import { AuthController } from "../../../src/modules/auth/auth.controller.js";
import type { AuthService } from "../../../src/modules/auth/auth.service.js";
import { env } from "../../../src/config/env.js";

describe("AuthController", () => {
  function setup() {
    const service = {
      register: vi.fn(),
      login: vi.fn(),
      refresh: vi.fn(),
      logout: vi.fn(),
    };

    const controller = new AuthController(service as unknown as AuthService);

    const req = {
      headers: {},
      get: vi.fn((name: string) => {
        if (name.toLowerCase() === "origin") {
          return env.CLIENT_URL;
        }

        return undefined;
      }),
    } as unknown as Request;

    const res = {
      locals: {
        validated: {
          body: {
            email: "customer@example.com",
            password: "Password123!",
          },
        },
      },
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
      cookie: vi.fn().mockReturnThis(),
      clearCookie: vi.fn().mockReturnThis(),
    } as unknown as Response;

    const next = vi.fn() as NextFunction;

    return { service, controller, req, res, next };
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should register a customer successfully", async () => {
    const { service, controller, req, res, next } = setup();

    const user = {
      id: "user-123",
      email: "customer@example.com",
      role: "CUSTOMER",
    };

    service.register.mockResolvedValue(user);

    await controller.register(req, res, next);

    expect(service.register).toHaveBeenCalledWith("customer@example.com", "Password123!");

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      message: "Registration successful",
      data: user,
    });
  });

  it("should log in and set an HTTP-only refresh cookie", async () => {
    const { service, controller, req, res, next } = setup();

    const result = {
      user: {
        id: "user-123",
        email: "customer@example.com",
        role: "CUSTOMER",
      },
      accessToken: "access-token",
      refreshToken: "refresh-token",
    };

    service.login.mockResolvedValue(result);

    await controller.login(req, res, next);

    expect(service.login).toHaveBeenCalledWith({
      email: "customer@example.com",
      password: "Password123!",
    });

    expect(res.cookie).toHaveBeenCalledWith(
      "orderflow_refresh",
      "refresh-token",
      expect.objectContaining({
        httpOnly: true,
        sameSite: "lax",
        path: "/api/auth",
        maxAge: 30 * 24 * 60 * 60 * 1000,
      }),
    );

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      message: "Login successful",
      data: {
        user: result.user,
        accessToken: "access-token",
      },
    });
  });

  it("should refresh the session using the refresh cookie", async () => {
    const { service, controller, req, res, next } = setup();

    req.headers.cookie = "other=value; orderflow_refresh=old-refresh-token";

    const result = {
      user: {
        id: "user-123",
        email: "customer@example.com",
        role: "CUSTOMER",
      },
      accessToken: "new-access-token",
      refreshToken: "new-refresh-token",
    };

    service.refresh.mockResolvedValue(result);

    await controller.refresh(req, res, next);

    expect(service.refresh).toHaveBeenCalledWith("old-refresh-token");

    expect(res.cookie).toHaveBeenCalledWith(
      "orderflow_refresh",
      "new-refresh-token",
      expect.objectContaining({
        httpOnly: true,
        sameSite: "lax",
        path: "/api/auth",
      }),
    );

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      message: "Session refreshed",
      data: {
        user: result.user,
        accessToken: "new-access-token",
      },
    });
  });

  it("should reject refresh requests from an untrusted origin", async () => {
    const { service, controller, req, res, next } = setup();

    vi.mocked(req.get).mockReturnValue("https://untrusted.example.com");

    await controller.refresh(req, res, next);

    expect(service.refresh).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 403,
        message: "Request origin is not allowed",
      }),
    );
  });

  it("should reject refresh requests without an origin", async () => {
    const { service, controller, req, res, next } = setup();

    vi.mocked(req.get).mockReturnValue(undefined);

    await controller.refresh(req, res, next);

    expect(service.refresh).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 403,
        message: "Request origin is not allowed",
      }),
    );
  });

  it("should log out and clear the refresh cookie", async () => {
    const { service, controller, req, res, next } = setup();

    req.headers.cookie = "orderflow_refresh=refresh-token";

    service.logout.mockResolvedValue(undefined);

    await controller.logout(req, res, next);

    expect(service.logout).toHaveBeenCalledWith("refresh-token");

    expect(res.clearCookie).toHaveBeenCalledWith(
      "orderflow_refresh",
      expect.objectContaining({
        httpOnly: true,
        sameSite: "lax",
        path: "/api/auth",
      }),
    );

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      message: "Logged out successfully",
      data: null,
    });
  });

  it("should reject logout requests from an untrusted origin", async () => {
    const { service, controller, req, res, next } = setup();

    vi.mocked(req.get).mockReturnValue("https://untrusted.example.com");

    await controller.logout(req, res, next);

    expect(service.logout).not.toHaveBeenCalled();
    expect(res.clearCookie).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 403,
        message: "Request origin is not allowed",
      }),
    );
  });
});
