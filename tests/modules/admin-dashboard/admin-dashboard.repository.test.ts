import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  OrderStatus,
  PaymentStatus,
  type PrismaClient,
} from "../../../generated/prisma/client.js";

import { AdminDashboardRepository } from "../../../src/modules/admin-dashboard/admin-dashboard.repository.js";

describe("AdminDashboardRepository", () => {
  const db = {
    order: {
      count: vi.fn(),
      groupBy: vi.fn(),
      aggregate: vi.fn(),
      findMany: vi.fn(),
    },
  };

  const repository = new AdminDashboardRepository(db as unknown as PrismaClient);

  beforeEach(() => {
    vi.clearAllMocks();

    db.order.count
      .mockResolvedValueOnce(20)
      .mockResolvedValueOnce(5)
      .mockResolvedValueOnce(3);

    db.order.groupBy.mockResolvedValue([
      {
        status: OrderStatus.PENDING,
        _count: { _all: 5 },
      },
      {
        status: OrderStatus.CONFIRMED,
        _count: { _all: 4 },
      },
      {
        status: OrderStatus.PROCESSING,
        _count: { _all: 3 },
      },
      {
        status: OrderStatus.SHIPPED,
        _count: { _all: 2 },
      },
      {
        status: OrderStatus.DELIVERED,
        _count: { _all: 5 },
      },
      {
        status: OrderStatus.CANCELLED,
        _count: { _all: 1 },
      },
    ] as never);

    db.order.aggregate.mockResolvedValue({
      _sum: {
        totalInPaise: 250000,
      },
    } as never);

    db.order.findMany.mockResolvedValue([
      {
        id: "order-1",
        orderNumber: "ORD-001",
        status: OrderStatus.CONFIRMED,
        totalInPaise: 150000,
        createdAt: new Date("2026-12-08T08:00:00.000Z"),
        user: {
          email: "customer@example.com",
        },
        items: [
          {
            productName: "Keyboard",
            quantity: 1,
            lineTotalInPaise: 150000,
          },
        ],
      },
    ] as never);
  });

  it("should return dashboard statistics", async () => {
    const result = await repository.getStats();

    expect(result.totalOrders).toBe(20);
    expect(result.pendingOrders).toBe(5);
    expect(result.todayOrders).toBe(3);
    expect(result.totalRevenueInPaise).toBe(250000);

    expect(result.ordersByStatus).toEqual({
      PENDING: 5,
      CONFIRMED: 4,
      PROCESSING: 3,
      SHIPPED: 2,
      DELIVERED: 5,
      CANCELLED: 1,
    });

    expect(result.recentOrders).toHaveLength(1);
  });

  it("should count revenue only from orders with successful payments", async () => {
    await repository.getStats();

    expect(db.order.aggregate).toHaveBeenCalledWith({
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
    });
  });

  it("should fetch only the five most recent orders", async () => {
    await repository.getStats();

    expect(db.order.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 5,
        orderBy: {
          createdAt: "desc",
        },
      }),
    );
  });

  it("should return zero revenue when no successful payments exist", async () => {
    db.order.aggregate.mockResolvedValueOnce({
      _sum: {
        totalInPaise: null,
      },
    } as never);

    const result = await repository.getStats();

    expect(result.totalRevenueInPaise).toBe(0);
  });

  it("should initialize missing order statuses with zero", async () => {
    db.order.groupBy.mockResolvedValueOnce([
      {
        status: OrderStatus.PENDING,
        _count: { _all: 2 },
      },
    ] as never);

    const result = await repository.getStats();

    expect(result.ordersByStatus.PENDING).toBe(2);
    expect(result.ordersByStatus.CONFIRMED).toBe(0);
    expect(result.ordersByStatus.PROCESSING).toBe(0);
    expect(result.ordersByStatus.SHIPPED).toBe(0);
    expect(result.ordersByStatus.DELIVERED).toBe(0);
    expect(result.ordersByStatus.CANCELLED).toBe(0);
  });
});
