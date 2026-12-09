import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";

import { AdminOrderController } from "../../../src/modules/admin-orders/admin-order.controller.js";
import type { AdminOrderService } from "../../../src/modules/admin-orders/admin-order.service.js";

describe("AdminOrderController", () => {
  const service = {
    getAllOrders: vi.fn(),
    getOrderById: vi.fn(),
    updateOrderStatus: vi.fn(),
  };

  const controller = new AdminOrderController(service as unknown as AdminOrderService);

  let req: Request;
  let res: Response;
  let next: NextFunction;

  const response = {
    status: vi.fn(),
    json: vi.fn(),
    locals: {
      validated: {},
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();

    response.status.mockReturnThis();
    response.json.mockReturnThis();

    req = {
      params: {},
      query: {},
      body: {},
      user: {
        userId: "admin-1",
      },
    } as unknown as Request;

    res = response as unknown as Response;
    next = vi.fn();

    res.locals = response.locals;
  });

  describe("getAllOrders", () => {
    it("should return all orders with pagination", async () => {
      const result = {
        orders: [
          {
            id: "order-1",
            status: "PENDING",
            totalAmount: 1500,
          },
        ],
        pagination: {
          page: 1,
          limit: 10,
          total: 1,
          totalPages: 1,
        },
      };

      service.getAllOrders.mockResolvedValue(result);

      response.locals.validated = {
        query: {
          page: 1,
          limit: 10,
        },
      };

      await controller.getAllOrders(req, res, next);

      await vi.waitFor(() => {
        expect(service.getAllOrders).toHaveBeenCalledWith(1, 10, undefined);

        expect(response.status).toHaveBeenCalledWith(200);

        expect(response.json).toHaveBeenCalledWith(
          expect.objectContaining({
            success: true,
            message: "Orders retrieved successfully",
            data: result.orders,
            pagination: result.pagination,
          }),
        );
      });

      expect(next).not.toHaveBeenCalled();
    });
  });

  describe("getOrderById", () => {
    it("should return an order by ID", async () => {
      const order = {
        id: "order-1",
        status: "PENDING",
        totalAmount: 1500,
      };

      service.getOrderById.mockResolvedValue(order);

      response.locals.validated = {
        params: {
          id: "order-1",
        },
      };

      await controller.getOrderById(req, res, next);

      await vi.waitFor(() => {
        expect(service.getOrderById).toHaveBeenCalledWith("order-1");

        expect(response.status).toHaveBeenCalledWith(200);

        expect(response.json).toHaveBeenCalledWith(
          expect.objectContaining({
            success: true,
            message: "Order retrieved successfully",
            data: order,
          }),
        );
      });

      expect(next).not.toHaveBeenCalled();
    });
  });

  describe("updateOrderStatus", () => {
    it("should update an order status and pass the authenticated admin ID", async () => {
      const updatedOrder = {
        id: "order-1",
        status: "PROCESSING",
      };

      service.updateOrderStatus.mockResolvedValue(updatedOrder);

      response.locals.validated = {
        params: {
          id: "order-1",
        },
        body: {
          status: "PROCESSING",
        },
      };

      await controller.updateOrderStatus(req, res, next);

      await vi.waitFor(() => {
        expect(service.updateOrderStatus).toHaveBeenCalledWith(
          "order-1",
          "PROCESSING",
          "admin-1",
        );

        expect(response.status).toHaveBeenCalledWith(200);

        expect(response.json).toHaveBeenCalledWith(
          expect.objectContaining({
            success: true,
            message: "Order status updated successfully",
            data: updatedOrder,
          }),
        );
      });

      expect(next).not.toHaveBeenCalled();
    });
  });

  describe("updateOrderStatus authentication", () => {
    it("should reject the request when the admin ID is missing", async () => {
      req = {
        params: {},
        query: {},
        body: {},
      } as Request;

      response.locals.validated = {
        params: {
          id: "order-1",
        },
        body: {
          status: "PROCESSING",
        },
      };

      await controller.updateOrderStatus(req, res, next);

      await vi.waitFor(() => {
        expect(next).toHaveBeenCalledWith(
          expect.objectContaining({
            statusCode: 401,
            message: "Authentication required",
          }),
        );
      });

      expect(service.updateOrderStatus).not.toHaveBeenCalled();
    });
  });
});
