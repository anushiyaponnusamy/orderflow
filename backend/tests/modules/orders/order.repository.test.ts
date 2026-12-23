import { describe, it, expect, vi, beforeEach } from "vitest";

import { OrderStatus, type PrismaClient } from "../../../generated/prisma/client.js";

import { OrderRepository } from "../../../src/modules/orders/order.repository.js";

describe("OrderRepository", () => {
  const userId = "user-123";
  const idempotencyKey = "123e4567-e89b-42d3-a456-426614174000";

  const cart = {
    id: "cart-123",
    userId,
    items: [
      {
        id: "cart-item-1",
        productId: "product-1",
        quantity: 2,
        product: {
          id: "product-1",
          name: "Wireless Mouse",
          priceInPaise: 50000,
          stockQuantity: 10,
          isActive: true,
        },
      },
    ],
  };

  const createdOrder = {
    id: "order-123",
    orderNumber: "ORD-123",
    userId,
    status: OrderStatus.PENDING,
    subtotalInPaise: 100000,
    totalInPaise: 100000,
    user: {
      email: "customer@example.com",
    },
    items: [
      {
        id: "order-item-1",
        productId: "product-1",
        productName: "Wireless Mouse",
        priceInPaise: 50000,
        quantity: 2,
        lineTotalInPaise: 100000,
      },
    ],
  };

  let tx: {
    order: {
      findUnique: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
      findUniqueOrThrow: ReturnType<typeof vi.fn>;
    };
    orderStatusHistory: {
      create: ReturnType<typeof vi.fn>;
    };
    outboxEvent: {
      create: ReturnType<typeof vi.fn>;
    };
    cart: {
      findUnique: ReturnType<typeof vi.fn>;
    };
    product: {
      updateMany: ReturnType<typeof vi.fn>;
    };
    cartItem: {
      deleteMany: ReturnType<typeof vi.fn>;
    };
  };

  let db: PrismaClient;
  let repository: OrderRepository;

  beforeEach(() => {
    vi.clearAllMocks();

    tx = {
      order: {
        findUnique: vi.fn().mockResolvedValue(null),
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue(createdOrder),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: vi.fn().mockResolvedValue({
          ...createdOrder,
          status: OrderStatus.CANCELLED,
        }),
      },

      orderStatusHistory: {
        create: vi.fn().mockResolvedValue({
          id: "history-123",
        }),
      },

      outboxEvent: {
        create: vi.fn().mockResolvedValue({
          id: "outbox-event-123",
        }),
      },

      cart: {
        findUnique: vi.fn().mockResolvedValue(cart),
      },

      product: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },

      cartItem: {
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };

    const transaction = vi.fn(
      async (callback: (transactionClient: typeof tx) => Promise<unknown>) =>
        callback(tx),
    );

    db = {
      $transaction: transaction,
      order: {
        findUnique: vi.fn().mockResolvedValue(null),
        findFirst: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaClient;

    repository = new OrderRepository(db);
  });

  // --------------------------------------------------
  // CREATE ORDER FROM CART
  // --------------------------------------------------

  describe("createOrderFromCart", () => {
    it("should create a pending order and reduce inventory without sending a confirmation event", async () => {
      const result = await repository.createOrderFromCart(userId, idempotencyKey);

      expect(tx.cart.findUnique).toHaveBeenCalledWith({
        where: { userId },
        include: {
          items: {
            include: {
              product: true,
            },
          },
        },
      });

      expect(tx.product.updateMany).toHaveBeenCalledWith({
        where: {
          id: "product-1",
          isActive: true,
          stockQuantity: {
            gte: 2,
          },
        },
        data: {
          stockQuantity: {
            decrement: 2,
          },
        },
      });

      expect(tx.order.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId,
            idempotencyKey,
            subtotalInPaise: 100000,
            totalInPaise: 100000,
          }),
          include: {
            items: true,
            user: {
              select: {
                email: true,
              },
            },
          },
        }),
      );

      const createData = tx.order.create.mock.calls[0][0].data as {
        createdAt: Date;
        estimatedDeliveryStartAt: Date;
        estimatedDeliveryEndAt: Date;
      };

      const orderCreatedAt = createData.createdAt;

      const expectedStart = new Date(
        Date.UTC(
          orderCreatedAt.getUTCFullYear(),
          orderCreatedAt.getUTCMonth(),
          orderCreatedAt.getUTCDate() + 5,
        ),
      );

      const expectedEnd = new Date(
        Date.UTC(
          orderCreatedAt.getUTCFullYear(),
          orderCreatedAt.getUTCMonth(),
          orderCreatedAt.getUTCDate() + 7,
        ),
      );

      expect(createData.estimatedDeliveryStartAt).toEqual(expectedStart);
      expect(createData.estimatedDeliveryEndAt).toEqual(expectedEnd);
      expect(tx.orderStatusHistory.create).toHaveBeenCalledWith({
        data: {
          orderId: "order-123",
          status: OrderStatus.PENDING,
          note: "Order placed",
          changedById: userId,
        },
      });

      // Checkout must not send confirmation before payment succeeds.
      expect(tx.outboxEvent.create).not.toHaveBeenCalled();

      expect(tx.cartItem.deleteMany).toHaveBeenCalledWith({
        where: {
          cartId: "cart-123",
        },
      });

      expect(result).toEqual(createdOrder);
    });

    it("should return the existing order for a repeated idempotency key", async () => {
      tx.order.findUnique.mockResolvedValue(createdOrder);

      const result = await repository.createOrderFromCart(userId, idempotencyKey);

      expect(result).toEqual(createdOrder);
      expect(tx.cart.findUnique).not.toHaveBeenCalled();
      expect(tx.product.updateMany).not.toHaveBeenCalled();
      expect(tx.order.create).not.toHaveBeenCalled();
      expect(tx.orderStatusHistory.create).not.toHaveBeenCalled();
      expect(tx.outboxEvent.create).not.toHaveBeenCalled();
    });

    it("should reject checkout when the cart is empty", async () => {
      tx.cart.findUnique.mockResolvedValue({
        id: "cart-123",
        userId,
        items: [],
      });

      await expect(
        repository.createOrderFromCart(userId, idempotencyKey),
      ).rejects.toThrow("Your cart is empty");

      expect(tx.order.create).not.toHaveBeenCalled();
      expect(tx.product.updateMany).not.toHaveBeenCalled();
      expect(tx.orderStatusHistory.create).not.toHaveBeenCalled();
      expect(tx.outboxEvent.create).not.toHaveBeenCalled();
    });

    it("should reject checkout when a product is inactive", async () => {
      tx.cart.findUnique.mockResolvedValue({
        ...cart,
        items: [
          {
            ...cart.items[0],
            product: {
              ...cart.items[0].product,
              isActive: false,
            },
          },
        ],
      });

      await expect(
        repository.createOrderFromCart(userId, idempotencyKey),
      ).rejects.toThrow("Wireless Mouse is no longer available");

      expect(tx.product.updateMany).not.toHaveBeenCalled();
      expect(tx.order.create).not.toHaveBeenCalled();
      expect(tx.orderStatusHistory.create).not.toHaveBeenCalled();
      expect(tx.outboxEvent.create).not.toHaveBeenCalled();
    });

    it("should reject checkout when available stock is insufficient", async () => {
      tx.cart.findUnique.mockResolvedValue({
        ...cart,
        items: [
          {
            ...cart.items[0],
            quantity: 20,
          },
        ],
      });

      await expect(
        repository.createOrderFromCart(userId, idempotencyKey),
      ).rejects.toThrow("Insufficient stock for Wireless Mouse");

      expect(tx.product.updateMany).not.toHaveBeenCalled();
      expect(tx.order.create).not.toHaveBeenCalled();
      expect(tx.orderStatusHistory.create).not.toHaveBeenCalled();
      expect(tx.outboxEvent.create).not.toHaveBeenCalled();
    });

    it("should reject checkout when stock changes before the atomic update", async () => {
      tx.product.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        repository.createOrderFromCart(userId, idempotencyKey),
      ).rejects.toThrow("Insufficient stock for Wireless Mouse");

      expect(tx.product.updateMany).toHaveBeenCalledTimes(1);
      expect(tx.order.create).not.toHaveBeenCalled();
      expect(tx.orderStatusHistory.create).not.toHaveBeenCalled();
      expect(tx.outboxEvent.create).not.toHaveBeenCalled();
    });
  });

  // --------------------------------------------------
  // ORDER TRACKING
  // --------------------------------------------------

  describe("findOrderTracking", () => {
    it("should return order tracking history for the customer", async () => {
      const tracking = {
        id: "order-123",
        orderNumber: "ORD-123",
        status: OrderStatus.CONFIRMED,
        createdAt: new Date("2026-12-08T10:00:00.000Z"),
        statusHistory: [
          {
            status: OrderStatus.PENDING,
            note: "Order placed",
            createdAt: new Date("2026-12-08T10:00:00.000Z"),
          },
          {
            status: OrderStatus.CONFIRMED,
            note: null,
            createdAt: new Date("2026-12-08T10:05:00.000Z"),
          },
        ],
      };

      vi.mocked(db.order.findFirst).mockResolvedValue(tracking as never);

      const result = await repository.findOrderTracking("order-123", userId);

      expect(db.order.findFirst).toHaveBeenCalledWith({
        where: {
          id: "order-123",
          userId,
        },
        select: {
          id: true,
          orderNumber: true,
          status: true,
          createdAt: true,
          statusHistory: {
            orderBy: {
              createdAt: "asc",
            },
            select: {
              status: true,
              note: true,
              createdAt: true,
            },
          },
        },
      });

      expect(result).toEqual(tracking);
    });

    it("should throw 404 when the order does not belong to the customer", async () => {
      vi.mocked(db.order.findFirst).mockResolvedValue(null);

      await expect(
        repository.findOrderTracking("order-123", "another-user"),
      ).rejects.toMatchObject({
        statusCode: 404,
        message: "Order not found",
      });

      expect(db.order.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: "order-123",
            userId: "another-user",
          },
        }),
      );
    });
  });

  // --------------------------------------------------
  // CANCEL ORDER
  // --------------------------------------------------

  describe("cancelOrder", () => {
    const cancellableOrder = {
      id: "order-123",
      userId,
      status: OrderStatus.PENDING,
      items: [
        {
          id: "item-1",
          productId: "product-1",
          quantity: 2,
        },
        {
          id: "item-2",
          productId: null,
          quantity: 1,
        },
      ],
    };

    it("should cancel the order and restore inventory", async () => {
      tx.order.findFirst.mockResolvedValue(cancellableOrder);

      const result = await repository.cancelOrder("order-123", userId);

      expect(tx.order.findFirst).toHaveBeenCalledWith({
        where: {
          id: "order-123",
          userId,
        },
        include: {
          items: true,
        },
      });

      expect(tx.order.updateMany).toHaveBeenCalledWith({
        where: {
          id: "order-123",
          userId,
          status: {
            in: [OrderStatus.PENDING],
          },
        },
        data: {
          status: OrderStatus.CANCELLED,
        },
      });

      expect(tx.orderStatusHistory.create).toHaveBeenCalledWith({
        data: {
          orderId: "order-123",
          status: OrderStatus.CANCELLED,
          note: "Order cancelled by customer",
          changedById: userId,
        },
      });

      expect(tx.product.updateMany).toHaveBeenCalledTimes(1);

      expect(tx.product.updateMany).toHaveBeenCalledWith({
        where: {
          id: "product-1",
        },
        data: {
          stockQuantity: {
            increment: 2,
          },
        },
      });

      expect(tx.order.findUniqueOrThrow).toHaveBeenCalledWith({
        where: {
          id: "order-123",
        },
        include: {
          items: true,
        },
      });

      expect(result.status).toBe(OrderStatus.CANCELLED);
    });

    it("should throw an error when the order does not exist", async () => {
      tx.order.findFirst.mockResolvedValue(null);

      await expect(repository.cancelOrder("order-123", userId)).rejects.toThrow(
        "Order not found",
      );

      expect(tx.order.updateMany).not.toHaveBeenCalled();
      expect(tx.product.updateMany).not.toHaveBeenCalled();
      expect(tx.orderStatusHistory.create).not.toHaveBeenCalled();
    });

    it("should reject cancellation when the order is shipped", async () => {
      tx.order.findFirst.mockResolvedValue({
        ...cancellableOrder,
        status: OrderStatus.SHIPPED,
      });

      await expect(repository.cancelOrder("order-123", userId)).rejects.toThrow(
        "This order can no longer be cancelled",
      );

      expect(tx.order.updateMany).not.toHaveBeenCalled();
      expect(tx.product.updateMany).not.toHaveBeenCalled();
      expect(tx.orderStatusHistory.create).not.toHaveBeenCalled();
    });

    it("should not restore inventory when the status update fails", async () => {
      tx.order.findFirst.mockResolvedValue(cancellableOrder);
      tx.order.updateMany.mockResolvedValue({ count: 0 });

      await expect(repository.cancelOrder("order-123", userId)).rejects.toThrow(
        "This order has already been cancelled or can no longer be cancelled",
      );

      expect(tx.product.updateMany).not.toHaveBeenCalled();
      expect(tx.orderStatusHistory.create).not.toHaveBeenCalled();
    });

    it("should skip inventory restoration for deleted products", async () => {
      tx.order.findFirst.mockResolvedValue({
        ...cancellableOrder,
        items: [
          {
            id: "item-2",
            productId: null,
            quantity: 1,
          },
        ],
      });

      await repository.cancelOrder("order-123", userId);

      expect(tx.orderStatusHistory.create).toHaveBeenCalledWith({
        data: {
          orderId: "order-123",
          status: OrderStatus.CANCELLED,
          note: "Order cancelled by customer",
          changedById: userId,
        },
      });

      expect(tx.product.updateMany).not.toHaveBeenCalled();
    });
  });
});
