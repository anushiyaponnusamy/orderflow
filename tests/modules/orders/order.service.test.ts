
import { beforeEach, describe, it, expect, vi } from "vitest";

const { addMock } = vi.hoisted(() => ({
  addMock: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../../../src/queues/order-notification.queue.js", () => ({
  orderNotificationQueue: {
    add: addMock,
  },
}));

import { AppError } from "../../../src/common/errors/app-error.js";
import { OrderService } from "../../../src/modules/orders/order.service.js";
import type { OrderRepository } from "../../../src/modules/orders/order.repository.js";

describe("OrderService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("placeOrder", () => {
    it("should place an order and enqueue an order notification", async () => {
      const order = {
        id: "order-123",
        orderNumber: "ORD-123",
        userId: "user-123",
        user: {
          email: "customer@example.com",
        },
      };

      const orderRepository = {
        createOrderFromCart: vi.fn().mockResolvedValue(order),
      } as unknown as OrderRepository;

      const orderService = new OrderService(orderRepository);

      const result = await orderService.placeOrder(
        "user-123",
        "idempotency-key-123",
      );

      expect(orderRepository.createOrderFromCart).toHaveBeenCalledWith(
        "user-123",
        "idempotency-key-123",
      );

      expect(addMock).toHaveBeenCalledWith(
        "order-confirmation",
        {
          orderId: "order-123",
          orderNumber: "ORD-123",
          userId: "user-123",
          email: "customer@example.com",
        },
        {
          jobId: "order-confirmation-order-123",
        },
      );

      expect(result).toEqual(order);
    });

    it("should propagate repository errors without enqueueing a notification", async () => {
      const orderRepository = {
        createOrderFromCart: vi
          .fn()
          .mockRejectedValue(new Error("Checkout failed")),
      } as unknown as OrderRepository;

      const orderService = new OrderService(orderRepository);

      await expect(
        orderService.placeOrder("user-123", "idempotency-key-123"),
      ).rejects.toThrow("Checkout failed");

      expect(addMock).not.toHaveBeenCalled();
    });
  });

  describe("getMyOrders", () => {
    it("should return orders with pagination details", async () => {
      const orders = [{ id: "order-1" }, { id: "order-2" }];

      const orderRepository = {
        findOrdersByUser: vi.fn().mockResolvedValue(orders),
        countOrdersByUser: vi.fn().mockResolvedValue(25),
      } as unknown as OrderRepository;

      const orderService = new OrderService(orderRepository);

      const result = await orderService.getMyOrders("user-123", 2, 10);

      expect(orderRepository.findOrdersByUser).toHaveBeenCalledWith(
        "user-123",
        10,
        10,
      );

      expect(orderRepository.countOrdersByUser).toHaveBeenCalledWith(
        "user-123",
      );

      expect(result).toEqual({
        orders,
        pagination: {
          page: 2,
          limit: 10,
          total: 25,
          totalPages: 3,
        },
      });
    });
  });

  describe("getOrderById", () => {
    it("should return an order when it exists", async () => {
      const order = {
        id: "order-123",
        userId: "user-123",
      };

      const orderRepository = {
        findOrderById: vi.fn().mockResolvedValue(order),
      } as unknown as OrderRepository;

      const orderService = new OrderService(orderRepository);

      const result = await orderService.getOrderById("order-123", "user-123");

      expect(orderRepository.findOrderById).toHaveBeenCalledWith(
        "order-123",
        "user-123",
      );

      expect(result).toEqual(order);
    });

    it("should throw 404 when the order does not exist", async () => {
      const orderRepository = {
        findOrderById: vi.fn().mockResolvedValue(null),
      } as unknown as OrderRepository;

      const orderService = new OrderService(orderRepository);

      await expect(
        orderService.getOrderById("order-123", "user-123"),
      ).rejects.toThrow(AppError);

      await expect(
        orderService.getOrderById("order-123", "user-123"),
      ).rejects.toThrow("Order not found");
    });
  });

  describe("getOrderTracking", () => {
    it("should return tracking history for the customer's order", async () => {
      const tracking = {
        id: "order-123",
        orderNumber: "ORD-123",
        status: "CONFIRMED",
        createdAt: new Date("2026-12-08T10:00:00.000Z"),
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

      const orderRepository = {
        findOrderTracking: vi.fn().mockResolvedValue(tracking),
      } as unknown as OrderRepository;

      const orderService = new OrderService(orderRepository);

      const result = await orderService.getOrderTracking(
        "order-123",
        "user-123",
      );

      expect(orderRepository.findOrderTracking).toHaveBeenCalledWith(
        "order-123",
        "user-123",
      );

      expect(result).toEqual(tracking);
    });

    it("should propagate the not found error", async () => {
      const orderRepository = {
        findOrderTracking: vi
          .fn()
          .mockRejectedValue(new AppError(404, "Order not found")),
      } as unknown as OrderRepository;

      const orderService = new OrderService(orderRepository);

      await expect(
        orderService.getOrderTracking("order-123", "another-user"),
      ).rejects.toThrow("Order not found");
    });
  });

  describe("cancelOrder", () => {
    it("should cancel an order using the repository", async () => {
      const order = {
        id: "order-123",
        status: "CANCELLED",
      };

      const orderRepository = {
        cancelOrder: vi.fn().mockResolvedValue(order),
      } as unknown as OrderRepository;

      const orderService = new OrderService(orderRepository);

      const result = await orderService.cancelOrder("order-123", "user-123");

      expect(orderRepository.cancelOrder).toHaveBeenCalledWith(
        "order-123",
        "user-123",
      );

      expect(result).toEqual(order);
    });

    it("should propagate cancellation errors from the repository", async () => {
      const orderRepository = {
        cancelOrder: vi
          .fn()
          .mockRejectedValue(
            new AppError(409, "This order can no longer be cancelled"),
          ),
      } as unknown as OrderRepository;

      const orderService = new OrderService(orderRepository);

      await expect(
        orderService.cancelOrder("order-123", "user-123"),
      ).rejects.toThrow("This order can no longer be cancelled");
    });
  });
});
