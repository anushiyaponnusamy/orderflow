import { Router } from "express";

import { validate } from "../../common/middleware/validate.middleware.js";
import { prisma } from "../../config/database.js";

import { OrderRepository } from "./order.repository.js";
import { OrderService } from "./order.service.js";
import { OrderController } from "./order.controller.js";

import {
  placeOrderSchema,
  getOrdersSchema,
  getOrderByIdSchema,
} from "./order.validation.js";
import { authenticate } from "../../middleware/auth.middleware.js";

const router = Router();

const orderRepository = new OrderRepository(prisma);
const orderService = new OrderService(orderRepository);
const orderController = new OrderController(orderService);

// All order routes require authentication.
router.use(authenticate);

// Place an order.
router.post("/", validate(placeOrderSchema), orderController.placeOrder);

// Get the customer's orders.
router.get("/", validate(getOrdersSchema), orderController.getMyOrders);

// Get order details.
router.get("/:id", validate(getOrderByIdSchema), orderController.getOrderById);

// Get order tracking timeline.
router.get(
  "/:id/tracking",
  validate(getOrderByIdSchema),
  orderController.getOrderTracking,
);

// Cancel an order.
router.patch("/:id/cancel", validate(getOrderByIdSchema), orderController.cancelOrder);

export default router;
