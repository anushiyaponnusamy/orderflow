
import { type OrderStatus, type PrismaClient } from "../../../generated/prisma/client.js";

import { AppError } from "../../common/errors/app-error.js";
import { OutboxRepository } from "../../repositories/outbox.repository.js";

type NotifiableOrderStatus =
  | "CONFIRMED"
  | "PROCESSING"
  | "SHIPPED"
  | "DELIVERED";

function isNotifiableOrderStatus(
  status: OrderStatus,
): status is NotifiableOrderStatus {
  return (
    status === "CONFIRMED" ||
    status === "PROCESSING" ||
    status === "SHIPPED" ||
    status === "DELIVERED"
  );
}

export class AdminOrderRepository {
  private readonly outboxRepository = new OutboxRepository();

  constructor(private readonly db: PrismaClient) {}

  async findAllOrders(skip: number, take: number, status?: OrderStatus) {
    return this.db.order.findMany({
      where: status ? { status } : {},
      orderBy: {
        createdAt: "desc",
      },
      skip,
      take,
      include: {
        items: true,
      },
    });
  }

  async countAllOrders(status?: OrderStatus) {
    return this.db.order.count({
      where: status ? { status } : {},
    });
  }

  async findOrderById(id: string) {
    return this.db.order.findUnique({
      where: { id },
      include: {
        items: true,
      },
    });
  }

  async updateOrderStatus(
    id: string,
    expectedStatus: OrderStatus,
    newStatus: OrderStatus,
    changedById?: string,
    note?: string,
  ) {
    return this.db.$transaction(async (tx) => {
      // 1. Update only if the order still has the expected status.
      const result = await tx.order.updateMany({
        where: {
          id,
          status: expectedStatus,
        },
        data: {
          status: newStatus,
        },
      });

      if (result.count !== 1) {
        throw new AppError(
          409,
          "Order status changed. Please refresh and try again",
        );
      }

      // 2. Record the successful status transition.
      await tx.orderStatusHistory.create({
        data: {
          orderId: id,
          status: newStatus,
          changedById: changedById ?? null,
          note: note ?? null,
        },
      });

      // 3. Fetch the updated order with customer email.
      const updatedOrder = await tx.order.findUniqueOrThrow({
        where: { id },
        include: {
          items: true,
          user: {
            select: {
              email: true,
            },
          },
        },
      });

      // 4. Save the notification event in the same transaction.
      if (isNotifiableOrderStatus(updatedOrder.status)) {
        await this.outboxRepository.createOrderStatusUpdateEvent(tx, {
          type: "ORDER_STATUS_UPDATE",
          orderId: updatedOrder.id,
          orderNumber: updatedOrder.orderNumber,
          userId: updatedOrder.userId,
          email: updatedOrder.user.email,
          status: updatedOrder.status,
        });
      }

      return updatedOrder;
    });
  }
}
