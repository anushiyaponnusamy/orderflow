import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";

import { AdminDashboardController } from "../../../src/modules/admin-dashboard/admin-dashboard.controller.js";
import type { AdminDashboardService } from "../../../src/modules/admin-dashboard/admin-dashboard.service.js";

describe("AdminDashboardController", () => {
  const service = {
    getStats: vi.fn(),
  };

  const controller = new AdminDashboardController(
    service as unknown as AdminDashboardService,
  );

  let req: Request;
  let res: Response;
  let next: NextFunction;

  const response = {
    status: vi.fn(),
    json: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();

    response.status.mockReturnThis();
    response.json.mockReturnThis();

    req = {} as Request;
    res = response as unknown as Response;
    next = vi.fn();
  });

  it("should return dashboard statistics", async () => {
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

    service.getStats.mockResolvedValue(stats);

    await controller.getStats(req, res, next);

    await vi.waitFor(() => {
      expect(service.getStats).toHaveBeenCalledOnce();
      expect(response.status).toHaveBeenCalledWith(200);
      expect(response.json).toHaveBeenCalledWith({
        success: true,
        message: "Dashboard statistics retrieved successfully",
        data: stats,
      });
    });

    expect(next).not.toHaveBeenCalled();
  });

  it("should forward service errors to error middleware", async () => {
    const error = new Error("Database unavailable");

    service.getStats.mockRejectedValue(error);

    await controller.getStats(req, res, next);

    await vi.waitFor(() => {
      expect(next).toHaveBeenCalledWith(error);
    });
  });
});
