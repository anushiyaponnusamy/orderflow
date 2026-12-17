import { randomUUID } from "node:crypto";

import {
  OrderStatus,
  PaymentStatus,
  type PrismaClient,
} from "../../../generated/prisma/client.js";

import { AppError } from "../../common/errors/app-error.js";
import { OutboxRepository } from "../../repositories/outbox.repository.js";

export type PaymentOutcome = "SUCCESS" | "FAILURE";

export class PaymentRepository {
  private readonly outboxRepository = new OutboxRepository();

  constructor(private readonly db: PrismaClient) {}

  async processPayment(
    orderId: string,
    userId: string,
    idempotencyKey: string,
    outcome: PaymentOutcome,
  ) {
    try {
      return await this.db.$transaction(async (tx) => {
        const order = await tx.order.findFirst({
          where: {
            id: orderId,
            userId,
          },
          include: {
            user: {
              select: {
                email: true,
              },
            },
          },
        });

        if (!order) {
          throw new AppError(404, "Order not found");
        }

        // Reuse the original result when the same key is submitted again.
        const existingAttempt = await tx.paymentAttempt.findUnique({
          where: {
            orderId_idempotencyKey: {
              orderId,
              idempotencyKey,
            },
          },
        });

        if (existingAttempt) {
          return existingAttempt;
        }

        if (order.status !== OrderStatus.PENDING) {
          throw new AppError(409, "Payment is not allowed for this order");
        }

        const succeeded = outcome === "SUCCESS";

        if (succeeded) {
          // Confirm the order only if it is still pending.
          const updateResult = await tx.order.updateMany({
            where: {
              id: orderId,
              userId,
              status: OrderStatus.PENDING,
            },
            data: {
              status: OrderStatus.CONFIRMED,
            },
          });

          if (updateResult.count !== 1) {
            throw new AppError(409, "Order status changed. Please retry payment");
          }

          // Record the status transition in the order timeline.
          await tx.orderStatusHistory.create({
            data: {
              orderId,
              status: OrderStatus.CONFIRMED,
              changedById: userId,
              note: "Payment completed successfully",
            },
          });

          // Queue the customer notification in the same transaction.
          await this.outboxRepository.createOrderStatusUpdateEvent(tx, {
            type: "ORDER_STATUS_UPDATE",
            orderId: order.id,
            orderNumber: order.orderNumber,
            userId: order.userId,
            email: order.user.email,
            status: "CONFIRMED",
          });
        }

        return tx.paymentAttempt.create({
          data: {
            orderId,
            idempotencyKey,
            status: succeeded ? PaymentStatus.SUCCEEDED : PaymentStatus.FAILED,
            amountInPaise: order.totalInPaise,
            providerReference: succeeded ? `SIM-${randomUUID()}` : null,
            failureReason: succeeded ? null : "Simulated payment failure",
          },
        });
      });
    } catch (error: unknown) {
      // Recover the original result if simultaneous requests use the same key.
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2002"
      ) {
        const existingAttempt = await this.db.paymentAttempt.findUnique({
          where: {
            orderId_idempotencyKey: {
              orderId,
              idempotencyKey,
            },
          },
        });

        if (existingAttempt) {
          return existingAttempt;
        }
      }

      throw error;
    }
  }

  async findPaymentAttempts(orderId: string, userId: string) {
    const order = await this.db.order.findFirst({
      where: {
        id: orderId,
        userId,
      },
    });

    if (!order) {
      throw new AppError(404, "Order not found");
    }

    return this.db.paymentAttempt.findMany({
      where: {
        orderId,
      },
      orderBy: {
        createdAt: "desc",
      },
    });
  }
}
