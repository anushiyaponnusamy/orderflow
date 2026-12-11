import { OutboxEventType, type Prisma } from "../../generated/prisma/client.js";

export interface OrderConfirmationOutboxPayload {
  type: "ORDER_CONFIRMATION";
  orderId: string;
  orderNumber: string;
  userId: string;
  email: string;
}

export interface OrderStatusOutboxPayload {
  type: "ORDER_STATUS_UPDATE";
  orderId: string;
  orderNumber: string;
  userId: string;
  email: string;
  status: "CONFIRMED" | "PROCESSING" | "SHIPPED" | "DELIVERED";
}

export class OutboxRepository {
  async createOrderConfirmationEvent(
    tx: Prisma.TransactionClient,
    payload: OrderConfirmationOutboxPayload,
  ) {
    const jsonPayload: Prisma.InputJsonObject = {
      type: payload.type,
      orderId: payload.orderId,
      orderNumber: payload.orderNumber,
      userId: payload.userId,
      email: payload.email,
    };

    return tx.outboxEvent.create({
      data: {
        eventType: OutboxEventType.ORDER_CONFIRMATION,
        aggregateType: "ORDER",
        aggregateId: payload.orderId,
        payload: jsonPayload,
      },
    });
  }

  async createOrderStatusUpdateEvent(
    tx: Prisma.TransactionClient,
    payload: OrderStatusOutboxPayload,
  ) {
    const jsonPayload: Prisma.InputJsonObject = {
      type: payload.type,
      orderId: payload.orderId,
      orderNumber: payload.orderNumber,
      userId: payload.userId,
      email: payload.email,
      status: payload.status,
    };

    return tx.outboxEvent.create({
      data: {
        eventType: OutboxEventType.ORDER_STATUS_UPDATE,
        aggregateType: "ORDER",
        aggregateId: payload.orderId,
        payload: jsonPayload,
      },
    });
  }
}
