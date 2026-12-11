
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  OrderStatus,
  OutboxEventType,
  type PrismaClient,
} from "../../../generated/prisma/client.js";
import { AdminOrderRepository } from "../../../src/modules/admin-orders/admin-order.repository.js";

describe("AdminOrderRepository", () => {
  let tx: {
    order: {
      findMany: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
      findUniqueOrThrow: ReturnType<typeof vi.fn>;
    };
    orderStatusHistory: {
      create: ReturnType<typeof vi.fn>;
    };
    outboxEvent: {
      create: ReturnType<typeof vi.fn>;
    };
  };

  let db: PrismaClient;
  let repository: AdminOrderRepository;

  beforeEach(() => {
    tx = {
      order: {
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
        findUnique: vi.fn().mockResolvedValue(null),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: vi.fn().mockResolvedValue({
          id: "order-1",
          orderNumber: "ORD-001",
          userId: "user-1",
          status: OrderStatus.PROCESSING,
          items: [],
          user: {
            email: "customer@example.com",
          },
        }),
      },
      orderStatusHistory: {
        create: vi.fn().mockResolvedValue({
          id: "history-1",
          orderId: "order-1",
          status: OrderStatus.PROCESSING,
        }),
      },
      outboxEvent: {
        create: vi.fn().mockResolvedValue({
          id: "outbox-1",
          eventType: OutboxEventType.ORDER_STATUS_UPDATE,
        }),
      },
    };

    const transaction = vi.fn(
      async (callback: (transactionClient: typeof tx) => Promise<unknown>) =>
        callback(tx),
    );

    db = {
      $transaction: transaction,
      order: tx.order,
    } as unknown as PrismaClient;

    repository = new AdminOrderRepository(db);
  });

  it("lists orders with pagination and status filter", async () => {
    await repository.findAllOrders(10, 10, OrderStatus.CONFIRMED);

    expect(tx.order.findMany).toHaveBeenCalledWith({
      where: { status: OrderStatus.CONFIRMED },
      orderBy: { createdAt: "desc" },
      skip: 10,
      take: 10,
      include: { items: true },
    });
  });

  it("counts orders with status filter", async () => {
    await repository.countAllOrders(OrderStatus.CONFIRMED);

    expect(tx.order.count).toHaveBeenCalledWith({
      where: { status: OrderStatus.CONFIRMED },
    });
  });

  it("finds an order by ID", async () => {
    await repository.findOrderById("order-1");

    expect(tx.order.findUnique).toHaveBeenCalledWith({
      where: { id: "order-1" },
      include: { items: true },
    });
  });

  it("updates order and records status history and outbox event", async () => {
    await repository.updateOrderStatus(
      "order-1",
      OrderStatus.CONFIRMED,
      OrderStatus.PROCESSING,
      "admin-1",
      "Order processing started",
    );

    expect(tx.order.updateMany).toHaveBeenCalledWith({
      where: {
        id: "order-1",
        status: OrderStatus.CONFIRMED,
      },
      data: {
        status: OrderStatus.PROCESSING,
      },
    });

    expect(tx.orderStatusHistory.create).toHaveBeenCalledWith({
      data: {
        orderId: "order-1",
        status: OrderStatus.PROCESSING,
        changedById: "admin-1",
        note: "Order processing started",
      },
    });

    expect(tx.order.findUniqueOrThrow).toHaveBeenCalledWith({
      where: { id: "order-1" },
      include: {
        items: true,
        user: {
          select: {
            email: true,
          },
        },
      },
    });

    expect(tx.outboxEvent.create).toHaveBeenCalledWith({
      data: {
        eventType: OutboxEventType.ORDER_STATUS_UPDATE,
        aggregateType: "ORDER",
        aggregateId: "order-1",
        payload: {
          type: "ORDER_STATUS_UPDATE",
          orderId: "order-1",
          orderNumber: "ORD-001",
          userId: "user-1",
          email: "customer@example.com",
          status: OrderStatus.PROCESSING,
        },
      },
    });
  });

  it("records null actor and note when they are not provided", async () => {
    await repository.updateOrderStatus(
      "order-1",
      OrderStatus.CONFIRMED,
      OrderStatus.PROCESSING,
    );

    expect(tx.orderStatusHistory.create).toHaveBeenCalledWith({
      data: {
        orderId: "order-1",
        status: OrderStatus.PROCESSING,
        changedById: null,
        note: null,
      },
    });

    expect(tx.outboxEvent.create).toHaveBeenCalledTimes(1);
  });

  it("rejects update if order status changed concurrently", async () => {
    tx.order.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      repository.updateOrderStatus(
        "order-1",
        OrderStatus.CONFIRMED,
        OrderStatus.PROCESSING,
      ),
    ).rejects.toMatchObject({
      statusCode: 409,
    });

    expect(tx.orderStatusHistory.create).not.toHaveBeenCalled();
    expect(tx.order.findUniqueOrThrow).not.toHaveBeenCalled();
    expect(tx.outboxEvent.create).not.toHaveBeenCalled();
  });
});
