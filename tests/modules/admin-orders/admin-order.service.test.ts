
import { beforeEach, describe, expect, it, vi } from "vitest";

import { OrderStatus } from "../../../generated/prisma/client.js";
import { AppError } from "../../../src/common/errors/app-error.js";
import type { AdminOrderRepository } from "../../../src/modules/admin-orders/admin-order.repository.js";

const { emitOrderStatusUpdate } = vi.hoisted(() => ({
  emitOrderStatusUpdate: vi.fn(),
}));

vi.mock("../../../src/socket/order-events.js", () => ({
  emitOrderStatusUpdate,
}));

import { AdminOrderService } from "../../../src/modules/admin-orders/admin-order.service.js";

describe("AdminOrderService", () => {
  let repository: {
    findAllOrders: ReturnType<typeof vi.fn>;
    countAllOrders: ReturnType<typeof vi.fn>;
    findOrderById: ReturnType<typeof vi.fn>;
    updateOrderStatus: ReturnType<typeof vi.fn>;
  };

  let service: AdminOrderService;

  const order = {
    id: "order-1",
    userId: "user-1",
    orderNumber: "ORD-001",
    status: OrderStatus.CONFIRMED,
    updatedAt: new Date("2026-12-08T10:00:00.000Z"),
    items: [],
  };

  const updatedOrder = {
    ...order,
    status: OrderStatus.PROCESSING,
    updatedAt: new Date("2026-12-08T10:05:00.000Z"),
    user: {
      email: "customer@example.com",
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();

    repository = {
      findAllOrders: vi.fn().mockResolvedValue([order]),
      countAllOrders: vi.fn().mockResolvedValue(1),
      findOrderById: vi.fn().mockResolvedValue(order),
      updateOrderStatus: vi.fn().mockResolvedValue(updatedOrder),
    };

    service = new AdminOrderService(
      repository as unknown as AdminOrderRepository,
    );
  });

  it("returns paginated orders", async () => {
    const result = await service.getAllOrders(1, 10);

    expect(result.orders).toEqual([order]);
    expect(result.pagination.total).toBe(1);
    expect(repository.findAllOrders).toHaveBeenCalledWith(0, 10, undefined);
  });

  it("throws 404 when order does not exist", async () => {
    repository.findOrderById.mockResolvedValue(null);

    await expect(service.getOrderById("missing")).rejects.toMatchObject({
      statusCode: 404,
    });
  });

  it("allows CONFIRMED to PROCESSING and records the admin ID", async () => {
    await service.updateOrderStatus(
      "order-1",
      OrderStatus.PROCESSING,
      "admin-1",
    );

    expect(repository.updateOrderStatus).toHaveBeenCalledWith(
      "order-1",
      OrderStatus.CONFIRMED,
      OrderStatus.PROCESSING,
      "admin-1",
    );
  });

  it("emits an order status update to the correct customer", async () => {
    await service.updateOrderStatus(
      "order-1",
      OrderStatus.PROCESSING,
      "admin-1",
    );

    expect(emitOrderStatusUpdate).toHaveBeenCalledWith("user-1", {
      orderId: "order-1",
      orderNumber: "ORD-001",
      status: OrderStatus.PROCESSING,
      updatedAt: "2026-12-08T10:05:00.000Z",
    });
  });

  it("does not enqueue email notifications directly", async () => {
    await service.updateOrderStatus(
      "order-1",
      OrderStatus.PROCESSING,
      "admin-1",
    );

    // Email notifications are now handled by the transactional Outbox worker.
    expect(repository.updateOrderStatus).toHaveBeenCalledOnce();
    expect(emitOrderStatusUpdate).toHaveBeenCalledOnce();
  });

  it("emits the event only after the repository update succeeds", async () => {
    repository.updateOrderStatus.mockRejectedValue(
      new AppError(409, "Order status changed. Please refresh and try again"),
    );

    await expect(
      service.updateOrderStatus("order-1", OrderStatus.PROCESSING, "admin-1"),
    ).rejects.toBeInstanceOf(AppError);

    expect(emitOrderStatusUpdate).not.toHaveBeenCalled();
  });

  it("rejects CONFIRMED to DELIVERED without emitting an event", async () => {
    await expect(
      service.updateOrderStatus("order-1", OrderStatus.DELIVERED, "admin-1"),
    ).rejects.toBeInstanceOf(AppError);

    expect(repository.updateOrderStatus).not.toHaveBeenCalled();
    expect(emitOrderStatusUpdate).not.toHaveBeenCalled();
  });

  it("rejects status update when order is missing", async () => {
    repository.findOrderById.mockResolvedValue(null);

    await expect(
      service.updateOrderStatus("missing", OrderStatus.PROCESSING, "admin-1"),
    ).rejects.toMatchObject({
      statusCode: 404,
    });

    expect(repository.updateOrderStatus).not.toHaveBeenCalled();
    expect(emitOrderStatusUpdate).not.toHaveBeenCalled();
  });
});
