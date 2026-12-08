import type { RequestHandler } from "express";

import { asyncHandler } from "../../common/middleware/async-handler.js";
import type { PaymentService } from "./payment.service.js";
import type { ProcessPaymentInput } from "./payment.validation.js";

export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  processPayment: RequestHandler = asyncHandler(async (req, res) => {
    const { params, headers, body } = res.locals.validated as ProcessPaymentInput;

    const payment = await this.paymentService.processPayment(
      params.id,
      req.user!.userId,
      headers["idempotency-key"],
      body.outcome,
    );

    res.status(201).json({
      success: true,
      message:
        payment.status === "SUCCEEDED"
          ? "Payment completed successfully"
          : "Payment failed",
      data: payment,
    });
  });

  getPaymentAttempts: RequestHandler = asyncHandler(async (req, res) => {
    const { params } = res.locals.validated as ProcessPaymentInput;

    const attempts = await this.paymentService.getPaymentAttempts(
      params.id,
      req.user!.userId,
    );

    res.status(200).json({
      success: true,
      message: "Payment attempts retrieved successfully",
      data: attempts,
    });
  });
}
