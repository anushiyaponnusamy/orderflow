import type { RequestHandler } from "express";

import { AppError } from "../../common/errors/app-error.js";
import { env } from "../../config/env.js";
import { asyncHandler } from "../../common/middleware/async-handler.js";
import type { RegisterInput, LoginRequestInput } from "./auth.validation.js";
import type { AuthService } from "./auth.service.js";

const REFRESH_COOKIE_NAME = "orderflow_refresh";
const REFRESH_COOKIE_PATH = "/api/auth";
const REFRESH_COOKIE_MAX_AGE = 30 * 24 * 60 * 60 * 1000;

function getRefreshCookieOptions() {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: REFRESH_COOKIE_PATH,
    maxAge: REFRESH_COOKIE_MAX_AGE,
  };
}

function getRefreshToken(req: Parameters<RequestHandler>[0]): string | undefined {
  const cookieHeader = req.headers.cookie;

  if (!cookieHeader) {
    return undefined;
  }

  const cookie = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${REFRESH_COOKIE_NAME}=`));

  if (!cookie) {
    return undefined;
  }

  const value = cookie.slice(REFRESH_COOKIE_NAME.length + 1);

  try {
    return decodeURIComponent(value);
  } catch {
    return undefined;
  }
}

function verifyRequestOrigin(req: Parameters<RequestHandler>[0]): void {
  const origin = req.get("origin");

  if (origin !== env.CLIENT_URL) {
    throw new AppError(403, "Request origin is not allowed");
  }
}

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register: RequestHandler = asyncHandler(async (_req, res) => {
    const { body } = res.locals.validated as RegisterInput;

    const user = await this.authService.register(body.email, body.password);

    res.status(201).json({
      success: true,
      message: "Registration successful",
      data: user,
    });
  });

  login: RequestHandler = asyncHandler(async (_req, res) => {
    const { body } = res.locals.validated as LoginRequestInput;

    const result = await this.authService.login({
      email: body.email,
      password: body.password,
    });

    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());

    res.status(200).json({
      success: true,
      message: "Login successful",
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
    });
  });

  refresh: RequestHandler = asyncHandler(async (req, res) => {
    verifyRequestOrigin(req);

    const result = await this.authService.refresh(getRefreshToken(req));

    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());

    res.status(200).json({
      success: true,
      message: "Session refreshed",
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
    });
  });

  logout: RequestHandler = asyncHandler(async (req, res) => {
    verifyRequestOrigin(req);

    await this.authService.logout(getRefreshToken(req));

    res.clearCookie(REFRESH_COOKIE_NAME, {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      path: REFRESH_COOKIE_PATH,
    });

    res.status(200).json({
      success: true,
      message: "Logged out successfully",
      data: null,
    });
  });
}
