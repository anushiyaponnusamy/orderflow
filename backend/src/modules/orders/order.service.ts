import { AppError } from "../../common/errors/app-error.js";
import type { OrderRepository } from "./order.repository.js";

export class OrderService {
  constructor(private readonly orderRepository: OrderRepository) {}

  async placeOrder(userId: string, idempotencyKey: string) {
    return this.orderRepository.createOrderFromCart(userId, idempotencyKey);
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
