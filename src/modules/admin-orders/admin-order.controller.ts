import type { RequestHandler } from "express";

import { AppError } from "../../common/errors/app-error.js";
import { asyncHandler } from "../../common/middleware/async-handler.js";
import type { AdminOrderService } from "./admin-order.service.js";

import type {
  GetAdminOrdersInput,
  GetAdminOrderByIdInput,
  UpdateAdminOrderStatusInput,
} from "./admin-order.validation.js";

export class AdminOrderController {
  constructor(private readonly adminOrderService: AdminOrderService) {}

  getAllOrders: RequestHandler = asyncHandler(async (_req, res) => {
    const { query } = res.locals.validated as GetAdminOrdersInput;

    const result = await this.adminOrderService.getAllOrders(
      query.page,
      query.limit,
      query.status,
    );

    res.status(200).json({
      success: true,
      message: "Orders retrieved successfully",
      data: result.orders,
      pagination: result.pagination,
    });
  });

  getOrderById: RequestHandler = asyncHandler(async (_req, res) => {
    const { params } = res.locals.validated as GetAdminOrderByIdInput;

    const order = await this.adminOrderService.getOrderById(params.id);

    res.status(200).json({
      success: true,
      message: "Order retrieved successfully",
      data: order,
    });
  });

  updateOrderStatus: RequestHandler = asyncHandler(async (req, res) => {
    const { params, body } = res.locals.validated as UpdateAdminOrderStatusInput;

    const adminId = req.user?.userId;

    if (!adminId) {
      throw new AppError(401, "Authentication required");
    }

    const order = await this.adminOrderService.updateOrderStatus(
      params.id,
      body.status,
      adminId,
    );

    res.status(200).json({
      success: true,
      message: "Order status updated successfully",
      data: order,
    });
  });
}
