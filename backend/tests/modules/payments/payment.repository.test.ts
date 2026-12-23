import { beforeEach, describe, expect, it, vi } from "vitest";
import { OrderStatus, PaymentStatus } from "../../../generated/prisma/client.js";
import { AppError } from "../../../src/common/errors/app-error.js";
import { PaymentRepository } from "../../../src/modules/payments/payment.repository.js";

const mocks = vi.hoisted(() => ({
  orderFindUnique: vi.fn(),
  orderUpdateMany: vi.fn(),
  paymentAttemptFindFirst: vi.fn(),
  paymentAttemptUpdate: vi.fn(),
  orderStatusHistoryCreate: vi.fn(),
  outboxEventCreate: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("../../../src/repositories/outbox.repository.js", () => ({
  OutboxRepository: class {
    createOrderConfirmationEvent = mocks.outboxEventCreate;
  },
}));

type MockTransaction = {
  order: {
    findUnique: ReturnType<typeof vi.fn>;
    updateMany: ReturnType<typeof vi.fn>;
  };
  paymentAttempt: {
    findFirst: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
  orderStatusHistory: {
    create: ReturnType<typeof vi.fn>;
  };
  outboxEvent: {
    create: ReturnType<typeof vi.fn>;
  };
};

describe("PaymentRepository", () => {
  let repository: PaymentRepository;
  let tx: MockTransaction;

  beforeEach(() => {
    vi.clearAllMocks();

    tx = {
      order: {
        findUnique: mocks.orderFindUnique,
        updateMany: mocks.orderUpdateMany,
      },
      paymentAttempt: {
        findFirst: mocks.paymentAttemptFindFirst,
        update: mocks.paymentAttemptUpdate,
      },
      orderStatusHistory: {
        create: mocks.orderStatusHistoryCreate,
      },
      outboxEvent: {
        create: mocks.outboxEventCreate,
      },
    };

    const db = {
      $transaction: mocks.transaction,
    };

    mocks.transaction.mockImplementation(
      async (callback: (transaction: MockTransaction) => Promise<unknown>) =>
        callback(tx),
    );

    repository = new PaymentRepository(
      db as unknown as ConstructorParameters<typeof PaymentRepository>[0],
    );
  });

  describe("confirmRazorpayPayment", () => {
    const orderId = "order-123";
    const razorpayOrderId = "razorpay-order-123";
    const razorpayPaymentId = "razorpay-payment-123";

    const order = {
      id: orderId,
      userId: "user-123",
      orderNumber: "ORD-123",
      status: OrderStatus.PENDING,
      user: {
        email: "customer@example.com",
      },
    };

    const attempt = {
      id: "attempt-123",
      orderId,
      providerReference: razorpayOrderId,
      providerPaymentId: null,
      status: PaymentStatus.PENDING,
    };

    it("confirms the order and records a successful payment", async () => {
      mocks.orderFindUnique.mockResolvedValue(order);
      mocks.paymentAttemptFindFirst.mockResolvedValue(attempt);
      mocks.orderUpdateMany.mockResolvedValue({ count: 1 });
      mocks.paymentAttemptUpdate.mockResolvedValue({
        ...attempt,
        status: PaymentStatus.SUCCEEDED,
        providerPaymentId: razorpayPaymentId,
      });
      mocks.orderStatusHistoryCreate.mockResolvedValue({});
      mocks.outboxEventCreate.mockResolvedValue({});

      const result = await repository.confirmRazorpayPayment(
        orderId,
        razorpayOrderId,
        razorpayPaymentId,
      );

      expect(result.status).toBe(PaymentStatus.SUCCEEDED);
      expect(mocks.orderUpdateMany).toHaveBeenCalledWith({
        where: {
          id: orderId,
          status: OrderStatus.PENDING,
        },
        data: {
          status: OrderStatus.CONFIRMED,
        },
      });
      expect(mocks.paymentAttemptUpdate).toHaveBeenCalled();
      expect(mocks.orderStatusHistoryCreate).toHaveBeenCalled();

      expect(mocks.outboxEventCreate).toHaveBeenCalledTimes(1);
      expect(mocks.outboxEventCreate).toHaveBeenCalledWith(tx, {
        type: "ORDER_CONFIRMATION",
        orderId,
        orderNumber: "ORD-123",
        userId: "user-123",
        email: "customer@example.com",
      });
    });

    it("returns the existing successful attempt for a duplicate confirmation", async () => {
      const successfulAttempt = {
        ...attempt,
        status: PaymentStatus.SUCCEEDED,
        providerPaymentId: razorpayPaymentId,
      };

      mocks.orderFindUnique.mockResolvedValue({
        ...order,
        status: OrderStatus.CONFIRMED,
      });
      mocks.paymentAttemptFindFirst.mockResolvedValue(successfulAttempt);

      const result = await repository.confirmRazorpayPayment(
        orderId,
        razorpayOrderId,
        razorpayPaymentId,
      );

      expect(result).toEqual(successfulAttempt);
      expect(mocks.orderUpdateMany).not.toHaveBeenCalled();
      expect(mocks.paymentAttemptUpdate).not.toHaveBeenCalled();
      expect(mocks.outboxEventCreate).not.toHaveBeenCalled();
    });

    it("rejects a different payment ID for an already successful attempt", async () => {
      mocks.orderFindUnique.mockResolvedValue(order);
      mocks.paymentAttemptFindFirst.mockResolvedValue({
        ...attempt,
        status: PaymentStatus.SUCCEEDED,
        providerPaymentId: "another-payment-id",
      });

      await expect(
        repository.confirmRazorpayPayment(orderId, razorpayOrderId, razorpayPaymentId),
      ).rejects.toBeInstanceOf(AppError);

      expect(mocks.orderUpdateMany).not.toHaveBeenCalled();
    });

    it("rejects when the order does not exist", async () => {
      mocks.orderFindUnique.mockResolvedValue(null);

      await expect(
        repository.confirmRazorpayPayment(orderId, razorpayOrderId, razorpayPaymentId),
      ).rejects.toBeInstanceOf(AppError);
    });

    it("rejects when the payment attempt does not exist", async () => {
      mocks.orderFindUnique.mockResolvedValue(order);
      mocks.paymentAttemptFindFirst.mockResolvedValue(null);

      await expect(
        repository.confirmRazorpayPayment(orderId, razorpayOrderId, razorpayPaymentId),
      ).rejects.toBeInstanceOf(AppError);
    });

    it("rejects when the order is not pending", async () => {
      mocks.orderFindUnique.mockResolvedValue({
        ...order,
        status: OrderStatus.CANCELLED,
      });
      mocks.paymentAttemptFindFirst.mockResolvedValue(attempt);

      await expect(
        repository.confirmRazorpayPayment(orderId, razorpayOrderId, razorpayPaymentId),
      ).rejects.toBeInstanceOf(AppError);
    });

    it("rejects when another request has already changed the order status", async () => {
      mocks.orderFindUnique.mockResolvedValue(order);
      mocks.paymentAttemptFindFirst.mockResolvedValue(attempt);
      mocks.orderUpdateMany.mockResolvedValue({ count: 0 });

      await expect(
        repository.confirmRazorpayPayment(orderId, razorpayOrderId, razorpayPaymentId),
      ).rejects.toBeInstanceOf(AppError);

      expect(mocks.paymentAttemptUpdate).not.toHaveBeenCalled();
    });
  });
});
