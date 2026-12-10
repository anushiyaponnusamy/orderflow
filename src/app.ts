import express from "express";
import cors from "cors";
import helmet from "helmet";

import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { prisma } from "./config/database.js";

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

// Global middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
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

// Feature modules
app.use("/api/products", productRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/admin/orders", adminOrderRoutes);
app.use("/api/admin/dashboard", adminDashboardRoutes);
// Global error handler - must be last
app.use(errorHandler);

export default app;
