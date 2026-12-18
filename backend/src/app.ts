import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import swaggerUi from "swagger-ui-express";
import { swaggerSpec } from "./config/swagger.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { prisma } from "./config/database.js";
import { redisConnection } from "./config/redis.js";

import { requestIdMiddleware } from "./middleware/request-id.middleware.js";

import { errorHandler } from "./common/middleware/error.middleware.js";
import { asyncHandler } from "./common/middleware/async-handler.js";

import productRoutes from "./modules/products/product.routes.js";
import authRoutes from "./modules/auth/auth.routes.js";
import cartRoutes from "./modules/cart/cart.routes.js";
import orderRoutes from "./modules/orders/order.routes.js";
import paymentRoutes from "./modules/payments/payment.routes.js";
import adminOrderRoutes from "./modules/admin-orders/admin-order.routes.js";
import adminDashboardRoutes from "./modules/admin-dashboard/admin-dashboard.routes.js";

const app = express();

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many authentication requests. Please try again after 15 minutes.",
  },
});

// Global middleware
app.use(helmet());
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  }),
);
app.use(
  express.json({
    limit: "1mb",
    verify: (req, _res, buffer) => {
      (req as typeof req & { rawBody?: Buffer }).rawBody = Buffer.from(buffer);
    },
  }),
);
app.use(requestIdMiddleware);

// Basic health check
app.get("/health", (_req, res) => {
  logger.info("Health check requested");

  res.status(200).json({
    success: true,
    message: "OrderFlow API is running",
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
  });
});

// Database health check
app.get(
  "/health/db",
  asyncHandler(async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      success: true,
      database: "connected",
    });
  }),
);

// Combined database and Redis readiness check
app.get(
  "/health/ready",
  asyncHandler(async (_req, res) => {
    const [databaseResult, redisResult] = await Promise.allSettled([
      prisma.$queryRaw`SELECT 1`,
      redisConnection.ping(),
    ]);

    const databaseConnected = databaseResult.status === "fulfilled";
    const redisConnected = redisResult.status === "fulfilled";
    const isReady = databaseConnected && redisConnected;

    res.status(isReady ? 200 : 503).json({
      success: isReady,
      message: isReady
        ? "All dependencies are available"
        : "One or more dependencies are unavailable",
      checks: {
        database: databaseConnected ? "connected" : "unavailable",
        redis: redisConnected ? "connected" : "unavailable",
      },
    });
  }),
);

// Feature modules
app.use("/api/products", productRoutes);
app.use("/api/auth", authRateLimiter, authRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/admin/orders", adminOrderRoutes);
app.use("/api/admin/dashboard", adminDashboardRoutes);

// Global error handler - must be last -
app.use(errorHandler);

// Swagger UI
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

export default app;
