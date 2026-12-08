import { Router } from "express";

import { UserRole } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/database.js";
import { authenticate } from "../../middleware/auth.middleware.js";
import { authorize } from "../../middleware/authorize.middleware.js";

import { AdminDashboardRepository } from "./admin-dashboard.repository.js";
import { AdminDashboardService } from "./admin-dashboard.service.js";
import { AdminDashboardController } from "./admin-dashboard.controller.js";

const router = Router();

const repository = new AdminDashboardRepository(prisma);
const service = new AdminDashboardService(repository);
const controller = new AdminDashboardController(service);

router.use(authenticate);
router.use(authorize(UserRole.ADMIN));

router.get("/stats", controller.getStats);

export default router;
