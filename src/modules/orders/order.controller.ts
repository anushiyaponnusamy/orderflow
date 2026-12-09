import type { RequestHandler } from "express";

import { asyncHandler } from "../../common/middleware/async-handler.js";
import type { OrderService } from "./order.service.js";
import type {
  PlaceOrderInput,
  GetOrdersInput,
  GetOrderByIdInput,
} from "./order.validation.js";

export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  placeOrder: RequestHandler = asyncHandler(async (req, res) => {
    const { headers } = res.locals.validated as PlaceOrderInput;

    const order = await this.orderService.placeOrder(
      req.user!.userId,
      headers["idempotency-key"],
    );

    res.status(201).json({
      success: true,
      message: "Order placed successfully",
      data: order,
    });
  });

  getMyOrders: RequestHandler = asyncHandler(async (req, res) => {
    const { query } = res.locals.validated as GetOrdersInput;

    const result = await this.orderService.getMyOrders(
      req.user!.userId,
      query.page,
      query.limit,
    );

    res.status(200).json({
      success: true,
      message: "Orders retrieved successfully",
      data: result.orders,
      pagination: result.pagination,
    });
  });

  getOrderById: RequestHandler = asyncHandler(async (req, res) => {
    const { params } = res.locals.validated as GetOrderByIdInput;

    const order = await this.orderService.getOrderById(params.id, req.user!.userId);

    res.status(200).json({
      success: true,
      message: "Order retrieved successfully",
      data: order,
    });
  });

  getOrderTracking: RequestHandler = asyncHandler(async (req, res) => {
    const { params } = res.locals.validated as GetOrderByIdInput;

    const tracking = await this.orderService.getOrderTracking(
      params.id,
      req.user!.userId,
    );

    res.status(200).json({
      success: true,
      message: "Order tracking retrieved successfully",
      data: tracking,
    });
  });

  cancelOrder: RequestHandler = asyncHandler(async (req, res) => {
    const { params } = res.locals.validated as GetOrderByIdInput;

    const order = await this.orderService.cancelOrder(params.id, req.user!.userId);

    res.status(200).json({
      success: true,
      message: "Order cancelled successfully",
      data: order,
    });
  });
}
