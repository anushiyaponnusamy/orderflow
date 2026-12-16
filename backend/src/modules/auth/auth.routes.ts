import { Router } from "express";

import { prisma } from "../../config/database.js";
import { validate } from "../../common/middleware/validate.middleware.js";
import { UserRepository } from "../users/user.repository.js";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";
import { RefreshSessionRepository } from "./refresh-session.repository.js";
import { loginSchema, registerSchema } from "./auth.validation.js";

const router = Router();

const userRepository = new UserRepository(prisma);
const refreshSessionRepository = new RefreshSessionRepository(prisma);

const authService = new AuthService(userRepository, refreshSessionRepository);

const authController = new AuthController(authService);

router.post("/register", validate(registerSchema), authController.register);
router.post("/login", validate(loginSchema), authController.login);
router.post("/refresh", authController.refresh);
router.post("/logout", authController.logout);

export default router;
