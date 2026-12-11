import { describe, it, expect, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";

import { PaymentController } from "../../../src/modules/payments/payment.controller.js";
import type { PaymentService } from "../../../src/modules/payments/payment.service.js";

describe("PaymentController", () => {
  function setup() {
    const service = {
      processPayment: vi.fn(),
      getPaymentAttempts: vi.fn(),
    };

    const controller = new PaymentController(service as unknown as PaymentService);

    const req = {
      user: {
        userId: "user-123",
        role: "CUSTOMER",
      },
    } as unknown as Request;

    const res = {
      locals: {
        validated: {
          params: { id: "order-123" },
          headers: {
            "idempotency-key": "123e4567-e89b-42d3-a456-426614174000",
          },
          body: { outcome: "SUCCESS" },
        },
      },
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    } as unknown as Response;

    const next = vi.fn() as NextFunction;

    return { service, controller, req, res, next };
  }

  it("should process successful payment", async () => {
    const { service, controller, req, res, next } = setup();

    const payment = { id: "payment-123", status: "SUCCEEDED" };

    service.processPayment.mockResolvedValue(payment);

    await controller.processPayment(req, res, next);

    expect(service.processPayment).toHaveBeenCalledWith(
      "order-123",
      "user-123",
      "123e4567-e89b-42d3-a456-426614174000",
      "SUCCESS",
    );

    expect(res.status).toHaveBeenCalledWith(201);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      message: "Payment completed successfully",
      data: payment,
    });
  });

  it("should return payment attempt history", async () => {
    const { service, controller, req, res, next } = setup();

    const attempts = [{ id: "payment-123", status: "FAILED" }];

    service.getPaymentAttempts.mockResolvedValue(attempts);

    await controller.getPaymentAttempts(req, res, next);

    expect(service.getPaymentAttempts).toHaveBeenCalledWith("order-123", "user-123");

    expect(res.status).toHaveBeenCalledWith(200);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      message: "Payment attempts retrieved successfully",
      data: attempts,
    });
  });
});
