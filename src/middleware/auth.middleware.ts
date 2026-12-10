import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";

import { AppError } from "../common/errors/app-error.js";
import { env } from "../config/env.js";
import { UserRole } from "../../generated/prisma/client.js";

export const authenticate: RequestHandler = (req, _res, next) => {
  const authorization = req.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    next(new AppError(401, "Authentication token is required"));
    return;
  }

  const token = authorization.slice("Bearer ".length);

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ["HS256"],
    });

    if (
      typeof decoded === "string" ||
      typeof decoded.userId !== "string" ||
      typeof decoded.role !== "string" ||
      !Object.values(UserRole).includes(decoded.role as UserRole)
    ) {
      next(new AppError(401, "Invalid authentication token"));
      return;
    }

    req.user = {
      userId: decoded.userId,
      role: decoded.role as UserRole,
    };

    next();
  } catch {
    next(new AppError(401, "Invalid or expired authentication token"));
  }
};
