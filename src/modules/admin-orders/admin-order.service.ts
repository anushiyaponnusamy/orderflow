
import { OrderStatus } from "../../../generated/prisma/client.js";

import { AppError } from "../../common/errors/app-error.js";
import { emitOrderStatusUpdate } from "../../socket/order-events.js";
import type { AdminOrderRepository } from "./admin-order.repository.js";

const allowedTransitions: Partial<Record<OrderStatus, OrderStatus[]>> = {
  [OrderStatus.CONFIRMED]: [OrderStatus.PROCESSING],
  [OrderStatus.PROCESSING]: [OrderStatus.SHIPPED],
  [OrderStatus.SHIPPED]: [OrderStatus.DELIVERED],
};

export class AdminOrderService {
  constructor(
    private readonly adminOrderRepository: AdminOrderRepository,
  ) {}

  async getAllOrders(
    page: number,
    limit: number,
    status?: OrderStatus,
  ) {
    const skip = (page - 1) * limit;

    const [orders, total] = await Promise.all([
      this.adminOrderRepository.findAllOrders(skip, limit, status),
      this.adminOrderRepository.countAllOrders(status),
    ]);

    return {
      orders,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getOrderById(id: string) {
    const order = await this.adminOrderRepository.findOrderById(id);

    if (!order) {
      throw new AppError(404, "Order not found");
    }

    return order;
  }

  async updateOrderStatus(
    id: string,
    newStatus: OrderStatus,
    changedById: string,
  ) {
    const order = await this.adminOrderRepository.findOrderById(id);

    if (!order) {
      throw new AppError(404, "Order not found");
    }

    const permittedStatuses = allowedTransitions[order.status];

    if (!permittedStatuses?.includes(newStatus)) {
      throw new AppError(
        409,
        `Cannot change order status from ${order.status} to ${newStatus}`,
      );
    }

    // The repository commits the status update and Outbox event
    // together in one database transaction.
    const updatedOrder = await this.adminOrderRepository.updateOrderStatus(
      id,
      order.status,
      newStatus,
      changedById,
    );

    // Notify connected customers after the transaction commits.
    emitOrderStatusUpdate(updatedOrder.userId, {
      orderId: updatedOrder.id,
      orderNumber: updatedOrder.orderNumber,
      status: updatedOrder.status,
      updatedAt: updatedOrder.updatedAt.toISOString(),
    });

    // Email notifications are published by the Outbox worker.
    return updatedOrder;
  }
}
