import {
  OrderStatus,
  PaymentStatus,
  type PrismaClient,
} from "../../../generated/prisma/client.js";

export class AdminDashboardRepository {
  constructor(private readonly db: PrismaClient) {}

  async getStats() {
    const now = new Date();
    const startOfToday = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );

    const startOfTomorrow = new Date(startOfToday.getTime() + 24 * 60 * 60 * 1000);

    const [
      totalOrders,
      pendingOrders,
      ordersByStatus,
      todayOrders,
      revenue,
      recentOrders,
    ] = await Promise.all([
      this.db.order.count(),

      this.db.order.count({
        where: {
          status: OrderStatus.PENDING,
        },
      }),

      this.db.order.groupBy({
        by: ["status"],
        _count: {
          _all: true,
        },
      }),

      this.db.order.count({
        where: {
          createdAt: {
            gte: startOfToday,
            lt: startOfTomorrow,
          },
        },
      }),

      this.db.order.aggregate({
        where: {
          paymentAttempts: {
            some: {
              status: PaymentStatus.SUCCEEDED,
            },
          },
        },
        _sum: {
          totalInPaise: true,
        },
      }),

      this.db.order.findMany({
        take: 5,
        orderBy: {
          createdAt: "desc",
        },
        select: {
          id: true,
          orderNumber: true,
          status: true,
          totalInPaise: true,
          createdAt: true,
          user: {
            select: {
              email: true,
            },
          },
          items: {
            select: {
              productName: true,
              quantity: true,
              lineTotalInPaise: true,
            },
          },
        },
      }),
    ]);

    const statusCounts = Object.fromEntries(
      Object.values(OrderStatus).map((status) => [
        status,
        ordersByStatus.find((item) => item.status === status)?._count._all ?? 0,
      ]),
    ) as Record<OrderStatus, number>;

    return {
      totalOrders,
      pendingOrders,
      todayOrders,
      ordersByStatus: statusCounts,
      totalRevenueInPaise: revenue._sum.totalInPaise ?? 0,
      recentOrders,
    };
  }
}
