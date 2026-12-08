import type { RequestHandler } from "express";
import { asyncHandler } from "../../common/middleware/async-handler.js";
import type { RegisterInput, LoginRequestInput } from "./auth.validation.js";
import type { AuthService } from "./auth.service.js";

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register: RequestHandler = asyncHandler(async (_req, res) => {
    const { body } = res.locals.validated as RegisterInput;

    const user = await this.authService.register(body.email, body.password);

    res.status(201).json({
      success: true,
      message: "Registration successful",
      data: user,
    });
  });

  login: RequestHandler = asyncHandler(async (_req, res) => {
    const { body } = res.locals.validated as LoginRequestInput;

    const result = await this.authService.login({
      email: body.email,
      password: body.password,
    });

    res.status(200).json({
      success: true,
      message: "Login successful",
      data: result,
    });
  });
}
