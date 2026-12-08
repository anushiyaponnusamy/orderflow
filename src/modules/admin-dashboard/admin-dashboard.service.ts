import type { AdminDashboardRepository } from "./admin-dashboard.repository.js";

export class AdminDashboardService {
  constructor(private readonly adminDashboardRepository: AdminDashboardRepository) {}

  async getStats() {
    return this.adminDashboardRepository.getStats();
  }
}
