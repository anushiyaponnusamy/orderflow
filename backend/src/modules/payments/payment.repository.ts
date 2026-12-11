import { randomUUID } from "node:crypto";

import {
  OrderStatus,
  PaymentStatus,
  type PrismaClient,
} from "../../../generated/prisma/client.js";

import { AppError } from "../../common/errors/app-error.js";

export type PaymentOutcome = "SUCCESS" | "FAILURE";

export class PaymentRepository {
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
        });

        if (!order) {
          throw new AppError(404, "Order not found");
        }

        // Return the original result when the same key is reused.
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

        // A successful payment must confirm the order atomically.
        if (succeeded) {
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
      // Recover the original result if simultaneous requests
      // use the same idempotency key.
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
