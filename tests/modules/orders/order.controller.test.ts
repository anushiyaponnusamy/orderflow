import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Request, Response, NextFunction } from "express";

import { OrderController } from "../../../src/modules/orders/order.controller.js";
import type { OrderService } from "../../../src/modules/orders/order.service.js";

describe("OrderController", () => {
  let orderService: {
    placeOrder: ReturnType<typeof vi.fn>;
    getMyOrders: ReturnType<typeof vi.fn>;
    getOrderById: ReturnType<typeof vi.fn>;
    getOrderTracking: ReturnType<typeof vi.fn>;
    cancelOrder: ReturnType<typeof vi.fn>;
  };

  let controller: OrderController;

  let req: Partial<Request>;
  let res: {
    locals: { validated: unknown };
    status: ReturnType<typeof vi.fn>;
    json: ReturnType<typeof vi.fn>;
  };
  let next: NextFunction;

  beforeEach(() => {
    vi.clearAllMocks();

    orderService = {
      placeOrder: vi.fn(),
      getMyOrders: vi.fn(),
      getOrderById: vi.fn(),
      getOrderTracking: vi.fn(),
      cancelOrder: vi.fn(),
    };

    controller = new OrderController(orderService as unknown as OrderService);

    req = {
      user: {
        userId: "user-123",
        role: "CUSTOMER",
      } as Request["user"],
    };

    res = {
      locals: {
        validated: {},
      },
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    };

    next = vi.fn();
  });

  describe("placeOrder", () => {
    it("should place an order successfully", async () => {
      const order = {
        id: "order-123",
        orderNumber: "ORD-123",
      };

      res.locals.validated = {
        headers: {
          "idempotency-key": "123e4567-e89b-42d3-a456-426614174000",
        },
      };

      orderService.placeOrder.mockResolvedValue(order);

      await controller.placeOrder(req as Request, res as unknown as Response, next);

      expect(orderService.placeOrder).toHaveBeenCalledWith(
        "user-123",
        "123e4567-e89b-42d3-a456-426614174000",
      );

      expect(res.status).toHaveBeenCalledWith(201);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Order placed successfully",
        data: order,
      });
    });

    it("should forward service errors to error middleware", async () => {
      res.locals.validated = {
        headers: {
          "idempotency-key": "123e4567-e89b-42d3-a456-426614174000",
        },
      };

      orderService.placeOrder.mockRejectedValue(new Error("Checkout failed"));

      await controller.placeOrder(req as Request, res as unknown as Response, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({
          message: "Checkout failed",
        }),
      );
    });
  });

  describe("getMyOrders", () => {
    it("should return customer orders with pagination", async () => {
      const orders = [{ id: "order-1" }, { id: "order-2" }];

      const pagination = {
        page: 1,
        limit: 10,
        total: 2,
        totalPages: 1,
      };

      res.locals.validated = {
        query: {
          page: 1,
          limit: 10,
        },
      };

      orderService.getMyOrders.mockResolvedValue({
        orders,
        pagination,
      });

      await controller.getMyOrders(req as Request, res as unknown as Response, next);

      expect(orderService.getMyOrders).toHaveBeenCalledWith("user-123", 1, 10);

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Orders retrieved successfully",
        data: orders,
        pagination,
      });
    });
  });

  describe("getOrderById", () => {
    it("should return an order successfully", async () => {
      const order = {
        id: "order-123",
        userId: "user-123",
      };

      res.locals.validated = {
        params: {
          id: "order-123",
        },
      };

      orderService.getOrderById.mockResolvedValue(order);

      await controller.getOrderById(req as Request, res as unknown as Response, next);

      expect(orderService.getOrderById).toHaveBeenCalledWith("order-123", "user-123");

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Order retrieved successfully",
        data: order,
      });
    });
  });

  describe("getOrderTracking", () => {
    it("should return order tracking history successfully", async () => {
      const tracking = {
        id: "order-123",
        orderNumber: "ORD-123",
        status: "CONFIRMED",
        statusHistory: [
          {
            status: "PENDING",
            note: "Order placed",
            createdAt: new Date("2026-12-08T10:00:00.000Z"),
          },
          {
            status: "CONFIRMED",
            note: null,
            createdAt: new Date("2026-12-08T10:05:00.000Z"),
          },
        ],
      };

      res.locals.validated = {
        params: {
          id: "order-123",
        },
      };

      orderService.getOrderTracking.mockResolvedValue(tracking);

      await controller.getOrderTracking(req as Request, res as unknown as Response, next);

      expect(orderService.getOrderTracking).toHaveBeenCalledWith("order-123", "user-123");

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Order tracking retrieved successfully",
        data: tracking,
      });
    });

    it("should forward tracking errors to error middleware", async () => {
      res.locals.validated = {
        params: {
          id: "order-123",
        },
      };

      orderService.getOrderTracking.mockRejectedValue(new Error("Order not found"));

      await controller.getOrderTracking(req as Request, res as unknown as Response, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({
          message: "Order not found",
        }),
      );
    });
  });

  describe("cancelOrder", () => {
    it("should cancel an order successfully", async () => {
      const order = {
        id: "order-123",
        status: "CANCELLED",
      };

      res.locals.validated = {
        params: {
          id: "order-123",
        },
      };

      orderService.cancelOrder.mockResolvedValue(order);

      await controller.cancelOrder(req as Request, res as unknown as Response, next);

      expect(orderService.cancelOrder).toHaveBeenCalledWith("order-123", "user-123");

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Order cancelled successfully",
        data: order,
      });
    });

    it("should forward cancellation errors to error middleware", async () => {
      res.locals.validated = {
        params: {
          id: "order-123",
        },
      };

      orderService.cancelOrder.mockRejectedValue(
        new Error("This order can no longer be cancelled"),
      );

      await controller.cancelOrder(req as Request, res as unknown as Response, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({
          message: "This order can no longer be cancelled",
        }),
      );
    });
  });
});
