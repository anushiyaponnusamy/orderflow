import { describe, it, expect, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";
import { PaymentController } from "../../../src/modules/payments/payment.controller.js";
import type { PaymentService } from "../../../src/modules/payments/payment.service.js";

describe("PaymentController", () => {
  function setup() {
    const service = {
      createRazorpayOrder: vi.fn(),
      verifyRazorpayPayment: vi.fn(),
      getPaymentAttempts: vi.fn(),
    };

    const controller = new PaymentController(service as unknown as PaymentService);

    const req = {
      user: { userId: "user-123", role: "CUSTOMER" },
    } as unknown as Request;

    const res = {
      locals: {
        validated: {
          params: { id: "123e4567-e89b-42d3-a456-426614174000" },
          headers: {
            "idempotency-key": "123e4567-e89b-42d3-a456-426614174001",
          },
          body: {
            razorpay_order_id: "order_razorpay123",
            razorpay_payment_id: "pay_razorpay123",
            razorpay_signature: "signature123",
          },
        },
      },
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    } as unknown as Response;

    return {
      service,
      controller,
      req,
      res,
      next: vi.fn() as NextFunction,
    };
  }

  it("creates a Razorpay order", async () => {
    const { service, controller, req, res, next } = setup();
    const payment = {
      keyId: "rzp_test_example",
      razorpayOrderId: "order_razorpay123",
      amount: 100000,
      currency: "INR",
    };

    service.createRazorpayOrder.mockResolvedValue(payment);

    await controller.createRazorpayOrder(req, res, next);

    expect(service.createRazorpayOrder).toHaveBeenCalledWith(
      "123e4567-e89b-42d3-a456-426614174000",
      "user-123",
      "123e4567-e89b-42d3-a456-426614174001",
    );

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      message: "Razorpay order created successfully",
      data: payment,
    });
  });

  it("verifies a Razorpay payment", async () => {
    const { service, controller, req, res, next } = setup();
    const payment = { id: "payment-123", status: "SUCCEEDED" };

    service.verifyRazorpayPayment.mockResolvedValue(payment);

    await controller.verifyRazorpayPayment(req, res, next);

    expect(service.verifyRazorpayPayment).toHaveBeenCalledWith(
      "123e4567-e89b-42d3-a456-426614174000",
      "order_razorpay123",
      "pay_razorpay123",
      "signature123",
    );

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      message: "Payment verified successfully",
      data: payment,
    });
  });

  it("retrieves payment attempt history", async () => {
    const { service, controller, req, res, next } = setup();
    const attempts = [{ id: "payment-123", status: "PENDING" }];

    service.getPaymentAttempts.mockResolvedValue(attempts);

    await controller.getPaymentAttempts(req, res, next);

    expect(service.getPaymentAttempts).toHaveBeenCalledWith(
      "123e4567-e89b-42d3-a456-426614174000",
      "user-123",
    );

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      message: "Payment history retrieved successfully",
      data: attempts,
    });
  });
});
