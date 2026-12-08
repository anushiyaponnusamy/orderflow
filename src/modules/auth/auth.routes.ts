import { Router } from "express";
import { prisma } from "../../config/database.js";
import { validate } from "../../common/middleware/validate.middleware.js";
import { UserRepository } from "../users/user.repository.js";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";
import { loginSchema, registerSchema } from "./auth.validation.js";

const router = Router();

const userRepository = new UserRepository(prisma);
const authService = new AuthService(userRepository);
const authController = new AuthController(authService);

router.post("/register", validate(registerSchema), authController.register);

router.post("/login", validate(loginSchema), authController.login);

export default router;
