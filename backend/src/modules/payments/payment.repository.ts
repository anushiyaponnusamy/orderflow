import {
  OrderStatus,
  PaymentStatus,
  type PrismaClient,
} from "../../../generated/prisma/client.js";
import { AppError } from "../../common/errors/app-error.js";
import { OutboxRepository } from "../../repositories/outbox.repository.js";

export class PaymentRepository {
  private readonly outboxRepository = new OutboxRepository();

  constructor(private readonly db: PrismaClient) {}

  async getOrderForPayment(orderId: string, userId: string) {
    const order = await this.db.order.findFirst({
      where: { id: orderId, userId },
      include: {
        user: {
          select: { email: true },
        },
      },
    });

    if (!order) {
      throw new AppError(404, "Order not found");
    }

    if (order.status !== OrderStatus.PENDING) {
      throw new AppError(409, "Payment is not allowed for this order");
    }

    return order;
  }

  async findAttemptByIdempotencyKey(orderId: string, idempotencyKey: string) {
    return this.db.paymentAttempt.findUnique({
      where: {
        orderId_idempotencyKey: {
          orderId,
          idempotencyKey,
        },
      },
    });
  }

  async createPendingAttempt(
    orderId: string,
    idempotencyKey: string,
    amountInPaise: number,
    razorpayOrderId: string,
  ) {
    return this.db.paymentAttempt.create({
      data: {
        orderId,
        idempotencyKey,
        status: PaymentStatus.PENDING,
        amountInPaise,
        providerReference: razorpayOrderId,
      },
    });
  }

  async findAttemptByProviderReference(razorpayOrderId: string) {
    return this.db.paymentAttempt.findFirst({
      where: {
        providerReference: razorpayOrderId,
      },
    });
  }

  async confirmRazorpayPayment(
    orderId: string,
    razorpayOrderId: string,
    razorpayPaymentId: string,
  ) {
    return this.db.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: {
          user: {
            select: { email: true },
          },
        },
      });

      if (!order) {
        throw new AppError(404, "Order not found");
      }

      const attempt = await tx.paymentAttempt.findFirst({
        where: {
          orderId,
          providerReference: razorpayOrderId,
        },
      });

      if (!attempt) {
        throw new AppError(404, "Payment attempt not found");
      }

      if (attempt.status === PaymentStatus.SUCCEEDED) {
        if (attempt.providerPaymentId !== razorpayPaymentId) {
          throw new AppError(409, "Payment attempt has already been completed");
        }

        return attempt;
      }

      if (attempt.status !== PaymentStatus.PENDING) {
        throw new AppError(409, "This payment attempt cannot be completed");
      }

      if (order.status !== OrderStatus.PENDING) {
        throw new AppError(409, "Order status changed. Please retry payment");
      }

      const updatedOrder = await tx.order.updateMany({
        where: {
          id: orderId,
          status: OrderStatus.PENDING,
        },
        data: {
          status: OrderStatus.CONFIRMED,
        },
      });

      if (updatedOrder.count !== 1) {
        throw new AppError(409, "Order status changed. Please retry payment");
      }

      const updatedAttempt = await tx.paymentAttempt.update({
        where: { id: attempt.id },
        data: {
          status: PaymentStatus.SUCCEEDED,
          providerPaymentId: razorpayPaymentId,
          failureReason: null,
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId,
          status: OrderStatus.CONFIRMED,
          note: "Payment completed successfully through Razorpay",
        },
      });

      await this.outboxRepository.createOrderStatusUpdateEvent(tx, {
        type: "ORDER_STATUS_UPDATE",
        orderId: order.id,
        orderNumber: order.orderNumber,
        userId: order.userId,
        email: order.user.email,
        status: "CONFIRMED",
      });

      return updatedAttempt;
    });
  }

  async markRazorpayPaymentFailed(
    razorpayOrderId: string,
    razorpayPaymentId: string,
    failureReason: string,
  ) {
    const attempt = await this.db.paymentAttempt.findFirst({
      where: {
        providerReference: razorpayOrderId,
      },
    });

    if (!attempt) {
      throw new AppError(404, "Payment attempt not found");
    }

    if (attempt.status === PaymentStatus.SUCCEEDED) {
      return attempt;
    }

    if (attempt.status === PaymentStatus.FAILED) {
      return attempt;
    }

    return this.db.paymentAttempt.update({
      where: { id: attempt.id },
      data: {
        status: PaymentStatus.FAILED,
        providerPaymentId: razorpayPaymentId || null,
        failureReason: failureReason || "Payment failed",
      },
    });
  }

  async recordWebhookEvent(eventId: string, eventType: string) {
    return this.db.razorpayWebhookEvent.create({
      data: {
        id: eventId,
        eventType,
      },
    });
  }

  async deleteWebhookEvent(eventId: string) {
    return this.db.razorpayWebhookEvent.deleteMany({
      where: { id: eventId },
    });
  }

  async findPaymentAttempts(orderId: string, userId: string) {
    const order = await this.db.order.findFirst({
      where: { id: orderId, userId },
      select: { id: true },
    });

    if (!order) {
      throw new AppError(404, "Order not found");
    }

    return this.db.paymentAttempt.findMany({
      where: { orderId },
      orderBy: { createdAt: "desc" },
    });
  }
}
