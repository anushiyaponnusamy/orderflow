import { Router } from "express";

import { validate } from "../../common/middleware/validate.middleware.js";
import { prisma } from "../../config/database.js";
import { authenticate } from "../../middleware/auth.middleware.js";
import { authorize } from "../../middleware/authorize.middleware.js";

import { AdminOrderRepository } from "./admin-order.repository.js";
import { AdminOrderService } from "./admin-order.service.js";
import { AdminOrderController } from "./admin-order.controller.js";

import {
  getAdminOrdersSchema,
  getAdminOrderByIdSchema,
  updateAdminOrderStatusSchema,
} from "./admin-order.validation.js";
import { UserRole } from "../../../generated/prisma/enums.js";

const router = Router();

const adminOrderRepository = new AdminOrderRepository(prisma);
const adminOrderService = new AdminOrderService(adminOrderRepository);
const adminOrderController = new AdminOrderController(adminOrderService);

router.use(authenticate);
router.use(authorize(UserRole.ADMIN as never));

router.get("/", validate(getAdminOrdersSchema), adminOrderController.getAllOrders);

router.get("/:id", validate(getAdminOrderByIdSchema), adminOrderController.getOrderById);

router.patch(
  "/:id/status",
  validate(updateAdminOrderStatusSchema),
  adminOrderController.updateOrderStatus,
);

export default router;
