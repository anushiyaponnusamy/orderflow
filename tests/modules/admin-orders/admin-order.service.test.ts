import { beforeEach, describe, expect, it, vi } from "vitest";

import { OrderStatus } from "../../../generated/prisma/client.js";
import { AppError } from "../../../src/common/errors/app-error.js";
import { AdminOrderService } from "../../../src/modules/admin-orders/admin-order.service.js";
import type { AdminOrderRepository } from "../../../src/modules/admin-orders/admin-order.repository.js";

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
    status: OrderStatus.CONFIRMED,
    items: [],
  };

  beforeEach(() => {
    repository = {
      findAllOrders: vi.fn().mockResolvedValue([order]),
      countAllOrders: vi.fn().mockResolvedValue(1),
      findOrderById: vi.fn().mockResolvedValue(order),
      updateOrderStatus: vi.fn().mockResolvedValue({
        ...order,
        status: OrderStatus.PROCESSING,
      }),
    };

    service = new AdminOrderService(repository as unknown as AdminOrderRepository);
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

  it("allows CONFIRMED to PROCESSING", async () => {
    await service.updateOrderStatus("order-1", OrderStatus.PROCESSING);

    expect(repository.updateOrderStatus).toHaveBeenCalledWith(
      "order-1",
      OrderStatus.CONFIRMED,
      OrderStatus.PROCESSING,
    );
  });

  it("rejects CONFIRMED to DELIVERED", async () => {
    await expect(
      service.updateOrderStatus("order-1", OrderStatus.DELIVERED),
    ).rejects.toBeInstanceOf(AppError);

    expect(repository.updateOrderStatus).not.toHaveBeenCalled();
  });

  it("rejects status update when order is missing", async () => {
    repository.findOrderById.mockResolvedValue(null);

    await expect(
      service.updateOrderStatus("missing", OrderStatus.PROCESSING),
    ).rejects.toMatchObject({
      statusCode: 404,
    });
  });
});
