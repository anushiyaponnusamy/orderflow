import type { Request, Response } from "express";

import { asyncHandler } from "../../common/middleware/async-handler.js";
import type { AdminDashboardService } from "./admin-dashboard.service.js";

export class AdminDashboardController {
  constructor(private readonly adminDashboardService: AdminDashboardService) {}

  getStats = asyncHandler(async (_req: Request, res: Response) => {
    const stats = await this.adminDashboardService.getStats();

    res.status(200).json({
      success: true,
      message: "Dashboard statistics retrieved successfully",
      data: stats,
    });
  });
}
