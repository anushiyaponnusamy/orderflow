import { Router } from "express";

import { validate } from "../../common/middleware/validate.middleware.js";
import { prisma } from "../../config/database.js";
import { authenticate } from "../../middleware/auth.middleware.js";

import { OrderRepository } from "./order.repository.js";
import { OrderService } from "./order.service.js";
import { OrderController } from "./order.controller.js";
import {
  placeOrderSchema,
  getOrdersSchema,
  getOrderByIdSchema,
} from "./order.validation.js";

import paymentRoutes from "../payments/payment.routes.js";

const router = Router();

const orderRepository = new OrderRepository(prisma);
const orderService = new OrderService(orderRepository);
const orderController = new OrderController(orderService);

router.use(authenticate);

router.post("/", validate(placeOrderSchema), orderController.placeOrder);
router.get("/", validate(getOrdersSchema), orderController.getMyOrders);
router.get("/:id", validate(getOrderByIdSchema), orderController.getOrderById);
router.patch("/:id/cancel", validate(getOrderByIdSchema), orderController.cancelOrder);

// Payment endpoints
router.use("/", paymentRoutes);

export default router;
