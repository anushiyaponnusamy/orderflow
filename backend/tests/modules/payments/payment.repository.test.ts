import { describe, it, expect, vi, beforeEach } from "vitest";

import {
  OrderStatus,
  PaymentStatus,
  type PrismaClient,
} from "../../../generated/prisma/client.js";

import { PaymentRepository } from "../../../src/modules/payments/payment.repository.js";

describe("PaymentRepository", () => {
  const order = {
    id: "order-123",
    userId: "user-123",
    orderNumber: "ORD-123",
    status: OrderStatus.PENDING,
    totalInPaise: 100000,
    user: {
      email: "customer@example.com",
    },
  };

  let tx: {
    order: {
      findFirst: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
    };
    paymentAttempt: {
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
    };
    orderStatusHistory: {
      create: ReturnType<typeof vi.fn>;
    };
    outboxEvent: {
      create: ReturnType<typeof vi.fn>;
    };
  };

  let db: PrismaClient;
  let repository: PaymentRepository;

  beforeEach(() => {
    vi.clearAllMocks();

    tx = {
      order: {
        findFirst: vi.fn().mockResolvedValue(order),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      paymentAttempt: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi
          .fn()
          .mockImplementation(({ data }) =>
            Promise.resolve({ id: "payment-123", ...data }),
          ),
      },
      orderStatusHistory: {
        create: vi.fn().mockResolvedValue({}),
      },
      outboxEvent: {
        create: vi.fn().mockResolvedValue({}),
      },
    };

    db = {
      $transaction: vi.fn(async (callback: (client: typeof tx) => Promise<unknown>) =>
        callback(tx),
      ),
      paymentAttempt: {
        findUnique: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([]),
      },
      order: {
        findFirst: vi.fn().mockResolvedValue(order),
      },
    } as unknown as PrismaClient;

    repository = new PaymentRepository(db);
  });

  it("should record a successful payment, confirm the order and create notification records", async () => {
    const result = await repository.processPayment(
      "order-123",
      "user-123",
      "key-123",
      "SUCCESS",
    );

    expect(tx.order.updateMany).toHaveBeenCalledWith({
      where: {
        id: "order-123",
        userId: "user-123",
        status: OrderStatus.PENDING,
      },
      data: {
        status: OrderStatus.CONFIRMED,
      },
    });

    expect(tx.orderStatusHistory.create).toHaveBeenCalledWith({
      data: {
        orderId: "order-123",
        status: OrderStatus.CONFIRMED,
        changedById: "user-123",
        note: "Payment completed successfully",
      },
    });

    expect(tx.outboxEvent.create).toHaveBeenCalledWith({
      data: {
        eventType: "ORDER_STATUS_UPDATE",
        aggregateType: "ORDER",
        aggregateId: "order-123",
        payload: {
          type: "ORDER_STATUS_UPDATE",
          orderId: "order-123",
          orderNumber: "ORD-123",
          userId: "user-123",
          email: "customer@example.com",
          status: "CONFIRMED",
        },
      },
    });

    expect(tx.paymentAttempt.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        orderId: "order-123",
        idempotencyKey: "key-123",
        status: PaymentStatus.SUCCEEDED,
        amountInPaise: 100000,
      }),
    });

    expect(result.status).toBe(PaymentStatus.SUCCEEDED);
  });

  it("should record a failed payment without confirming the order", async () => {
    const result = await repository.processPayment(
      "order-123",
      "user-123",
      "key-123",
      "FAILURE",
    );

    expect(tx.order.updateMany).not.toHaveBeenCalled();
    expect(tx.orderStatusHistory.create).not.toHaveBeenCalled();
    expect(tx.outboxEvent.create).not.toHaveBeenCalled();

    expect(tx.paymentAttempt.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        status: PaymentStatus.FAILED,
        failureReason: "Simulated payment failure",
        providerReference: null,
      }),
    });

    expect(result.status).toBe(PaymentStatus.FAILED);
  });

  it("should return the existing attempt for a repeated key", async () => {
    const existingAttempt = {
      id: "payment-123",
      status: PaymentStatus.FAILED,
    };

    tx.paymentAttempt.findUnique.mockResolvedValue(existingAttempt);

    const result = await repository.processPayment(
      "order-123",
      "user-123",
      "key-123",
      "SUCCESS",
    );

    expect(result).toEqual(existingAttempt);
    expect(tx.paymentAttempt.create).not.toHaveBeenCalled();
    expect(tx.order.updateMany).not.toHaveBeenCalled();
    expect(tx.orderStatusHistory.create).not.toHaveBeenCalled();
    expect(tx.outboxEvent.create).not.toHaveBeenCalled();
  });

  it("should reject payment for an order that does not exist", async () => {
    tx.order.findFirst.mockResolvedValue(null);

    await expect(
      repository.processPayment("order-123", "user-123", "key-123", "SUCCESS"),
    ).rejects.toThrow("Order not found");
  });

  it("should reject payment for an already confirmed order", async () => {
    tx.order.findFirst.mockResolvedValue({
      ...order,
      status: OrderStatus.CONFIRMED,
    });

    await expect(
      repository.processPayment("order-123", "user-123", "key-123", "SUCCESS"),
    ).rejects.toThrow("Payment is not allowed for this order");
  });

  it("should recover an existing attempt after a duplicate-key error", async () => {
    const existingAttempt = {
      id: "payment-123",
      status: PaymentStatus.SUCCEEDED,
    };

    const duplicateError = Object.assign(new Error("Unique constraint failed"), {
      code: "P2002",
    });

    (db.$transaction as ReturnType<typeof vi.fn>).mockRejectedValue(duplicateError);

    (db.paymentAttempt.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(
      existingAttempt,
    );

    const result = await repository.processPayment(
      "order-123",
      "user-123",
      "key-123",
      "SUCCESS",
    );

    expect(result).toEqual(existingAttempt);
  });

  it("should retrieve payment attempts for the order owner", async () => {
    const attempts = [
      { id: "payment-1", status: PaymentStatus.FAILED },
      { id: "payment-2", status: PaymentStatus.SUCCEEDED },
    ];

    (db.paymentAttempt.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(attempts);

    const result = await repository.findPaymentAttempts("order-123", "user-123");

    expect(db.paymentAttempt.findMany).toHaveBeenCalledWith({
      where: { orderId: "order-123" },
      orderBy: { createdAt: "desc" },
    });

    expect(result).toEqual(attempts);
  });
});
