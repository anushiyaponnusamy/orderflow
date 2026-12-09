
import { AppError } from "../../common/errors/app-error.js";
import { orderNotificationQueue } from "../../queues/order-notification.queue.js";
import type { OrderRepository } from "./order.repository.js";

export class OrderService {
  constructor(private readonly orderRepository: OrderRepository) {}

  async placeOrder(userId: string, idempotencyKey: string) {
    // The repository commits the PostgreSQL transaction before returning.
    const order = await this.orderRepository.createOrderFromCart(
      userId,
      idempotencyKey,
    );

    // Queue the notification after the order has been committed.
    // A stable job ID prevents duplicate jobs for the same order.
    await orderNotificationQueue.add(
      "order-confirmation",
      {
        orderId: order.id,
        orderNumber: order.orderNumber,
        userId: order.userId,
        email: order.user.email,
      },
      {
        jobId: `order-confirmation-${order.id}`,
      },
    );

    return order;
  }

  async getMyOrders(userId: string, page: number, limit: number) {
    const skip = (page - 1) * limit;

    const [orders, total] = await Promise.all([
      this.orderRepository.findOrdersByUser(userId, skip, limit),
      this.orderRepository.countOrdersByUser(userId),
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

  async getOrderById(id: string, userId: string) {
    const order = await this.orderRepository.findOrderById(id, userId);

    if (!order) {
      throw new AppError(404, "Order not found");
    }

    return order;
  }

  async getOrderTracking(id: string, userId: string) {
    return this.orderRepository.findOrderTracking(id, userId);
  }

  async cancelOrder(id: string, userId: string) {
    return this.orderRepository.cancelOrder(id, userId);
  }
}
