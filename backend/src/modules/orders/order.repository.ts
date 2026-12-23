import { randomUUID } from "node:crypto";

import { OrderStatus, type PrismaClient } from "../../../generated/prisma/client.js";

import { AppError } from "../../common/errors/app-error.js";

export class OrderRepository {
  constructor(private readonly db: PrismaClient) {}

  async createOrderFromCart(userId: string, idempotencyKey: string) {
    try {
      return await this.db.$transaction(async (tx) => {
        // 1. Check whether this checkout was already processed.
        const existingOrder = await tx.order.findUnique({
          where: {
            userId_idempotencyKey: {
              userId,
              idempotencyKey,
            },
          },
          include: {
            items: true,
            user: {
              select: {
                email: true,
              },
            },
          },
        });

        if (existingOrder) {
          return existingOrder;
        }

        // 2. Fetch the customer's cart.
        const cart = await tx.cart.findUnique({
          where: { userId },
          include: {
            items: {
              include: {
                product: true,
              },
            },
          },
        });

        if (!cart || cart.items.length === 0) {
          throw new AppError(400, "Your cart is empty");
        }

        // 3. Validate products and calculate subtotal.
        let subtotalInPaise = 0;

        for (const item of cart.items) {
          if (!item.product.isActive) {
            throw new AppError(409, `${item.product.name} is no longer available`);
          }

          if (item.product.stockQuantity < item.quantity) {
            throw new AppError(409, `Insufficient stock for ${item.product.name}`);
          }

          subtotalInPaise += item.product.priceInPaise * item.quantity;
        }

        // 4. Atomically reduce inventory.
        for (const item of cart.items) {
          const stockUpdate = await tx.product.updateMany({
            where: {
              id: item.productId,
              isActive: true,
              stockQuantity: {
                gte: item.quantity,
              },
            },
            data: {
              stockQuantity: {
                decrement: item.quantity,
              },
            },
          });

          if (stockUpdate.count !== 1) {
            throw new AppError(409, `Insufficient stock for ${item.product.name}`);
          }
        }

        // 5. Calculate and persist the estimated delivery window.
        // Estimates use UTC calendar dates: 5-7 days after order creation.
        const orderCreatedAt = new Date();

        const estimatedDeliveryStartAt = new Date(
          Date.UTC(
            orderCreatedAt.getUTCFullYear(),
            orderCreatedAt.getUTCMonth(),
            orderCreatedAt.getUTCDate() + 5,
          ),
        );

        const estimatedDeliveryEndAt = new Date(
          Date.UTC(
            orderCreatedAt.getUTCFullYear(),
            orderCreatedAt.getUTCMonth(),
            orderCreatedAt.getUTCDate() + 7,
          ),
        );

        // 6. Create order with product snapshots and delivery estimates.
        const order = await tx.order.create({
          data: {
            orderNumber: `ORD-${randomUUID()}`,
            userId,
            idempotencyKey,
            subtotalInPaise,
            totalInPaise: subtotalInPaise,
            createdAt: orderCreatedAt,
            estimatedDeliveryStartAt,
            estimatedDeliveryEndAt,
            items: {
              create: cart.items.map((item) => ({
                productId: item.productId,
                productName: item.product.name,
                priceInPaise: item.product.priceInPaise,
                quantity: item.quantity,
                lineTotalInPaise: item.product.priceInPaise * item.quantity,
              })),
            },
          },
          include: {
            items: true,
            user: {
              select: {
                email: true,
              },
            },
          },
        });

        // 6. Record initial order status.
        await tx.orderStatusHistory.create({
          data: {
            orderId: order.id,
            status: OrderStatus.PENDING,
            note: "Order placed",
            changedById: userId,
          },
        });

        // 7. Clear the cart after successful order creation.
        await tx.cartItem.deleteMany({
          where: {
            cartId: cart.id,
          },
        });

        return order;
      });
    } catch (error: unknown) {
      // Handle simultaneous requests with the same idempotency key.
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2002"
      ) {
        const existingOrder = await this.db.order.findUnique({
          where: {
            userId_idempotencyKey: {
              userId,
              idempotencyKey,
            },
          },
          include: {
            items: true,
            user: {
              select: {
                email: true,
              },
            },
          },
        });

        if (existingOrder) {
          return existingOrder;
        }
      }

      throw error;
    }
  }

  // Get paginated order history for a customer.
  async findOrdersByUser(userId: string, skip: number, take: number) {
    return this.db.order.findMany({
      where: { userId },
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

  // Count the customer's orders for pagination.
  async countOrdersByUser(userId: string) {
    return this.db.order.count({
      where: { userId },
    });
  }

  // Find an order belonging to a specific customer.
  async findOrderById(id: string, userId: string) {
    return this.db.order.findFirst({
      where: {
        id,
        userId,
      },
      include: {
        items: true,
      },
    });
  }

  // Get the status timeline for an order owned by the customer.
  async findOrderTracking(id: string, userId: string) {
    const order = await this.db.order.findFirst({
      where: {
        id,
        userId,
      },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        createdAt: true,
        statusHistory: {
          orderBy: {
            createdAt: "asc",
          },
          select: {
            status: true,
            note: true,
            createdAt: true,
          },
        },
      },
    });

    if (!order) {
      throw new AppError(404, "Order not found");
    }

    return order;
  }

  async cancelOrder(id: string, userId: string) {
    return this.db.$transaction(async (tx) => {
      // 1. Find the customer's order.
      const order = await tx.order.findFirst({
        where: {
          id,
          userId,
        },
        include: {
          items: true,
        },
      });

      if (!order) {
        throw new AppError(404, "Order not found");
      }

      // 2. Only pending orders can be cancelled.
      const cancellableStatuses: OrderStatus[] = [OrderStatus.PENDING];

      if (!cancellableStatuses.includes(order.status)) {
        throw new AppError(409, "This order can no longer be cancelled");
      }

      // 3. Change status only if it is still cancellable.
      const updateResult = await tx.order.updateMany({
        where: {
          id,
          userId,
          status: {
            in: cancellableStatuses,
          },
        },
        data: {
          status: OrderStatus.CANCELLED,
        },
      });

      if (updateResult.count !== 1) {
        throw new AppError(
          409,
          "This order has already been cancelled or can no longer be cancelled",
        );
      }

      // 4. Record cancellation.
      await tx.orderStatusHistory.create({
        data: {
          orderId: id,
          status: OrderStatus.CANCELLED,
          note: "Order cancelled by customer",
          changedById: userId,
        },
      });

      // 5. Restore inventory for every order item.
      for (const item of order.items) {
        if (!item.productId) {
          continue;
        }

        await tx.product.updateMany({
          where: {
            id: item.productId,
          },
          data: {
            stockQuantity: {
              increment: item.quantity,
            },
          },
        });
      }

      // 6. Return the updated order.
      return tx.order.findUniqueOrThrow({
        where: { id },
        include: {
          items: true,
        },
      });
    });
  }
}
