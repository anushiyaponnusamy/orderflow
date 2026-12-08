import { beforeEach, describe, expect, it, vi } from "vitest";

import { AdminDashboardService } from "../../../src/modules/admin-dashboard/admin-dashboard.service.js";
import type { AdminDashboardRepository } from "../../../src/modules/admin-dashboard/admin-dashboard.repository.js";

describe("AdminDashboardService", () => {
  const repository = {
    getStats: vi.fn(),
  };

  const service = new AdminDashboardService(
    repository as unknown as AdminDashboardRepository,
  );

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return dashboard statistics from the repository", async () => {
    const stats = {
      totalOrders: 20,
      pendingOrders: 5,
      todayOrders: 3,
      totalRevenueInPaise: 250000,
      ordersByStatus: {
        PENDING: 5,
        CONFIRMED: 4,
        PROCESSING: 3,
        SHIPPED: 2,
        DELIVERED: 5,
        CANCELLED: 1,
      },
      recentOrders: [],
    };

    repository.getStats.mockResolvedValue(stats);

    const result = await service.getStats();

    expect(repository.getStats).toHaveBeenCalledOnce();
    expect(result).toEqual(stats);
  });

  it("should propagate repository errors", async () => {
    const error = new Error("Database unavailable");

    repository.getStats.mockRejectedValue(error);

    await expect(service.getStats()).rejects.toThrow("Database unavailable");
  });
});
