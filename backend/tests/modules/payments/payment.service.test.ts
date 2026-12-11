import { describe, it, expect, vi } from "vitest";

import { PaymentService } from "../../../src/modules/payments/payment.service.js";
import type { PaymentRepository } from "../../../src/modules/payments/payment.repository.js";

describe("PaymentService", () => {
  it("should process a payment through the repository", async () => {
    const payment = {
      id: "payment-123",
      status: "SUCCEEDED",
    };

    const repository = {
      processPayment: vi.fn().mockResolvedValue(payment),
    } as unknown as PaymentRepository;

    const service = new PaymentService(repository);

    const result = await service.processPayment(
      "order-123",
      "user-123",
      "key-123",
      "SUCCESS",
    );

    expect(repository.processPayment).toHaveBeenCalledWith(
      "order-123",
      "user-123",
      "key-123",
      "SUCCESS",
    );

    expect(result).toEqual(payment);
  });

  it("should retrieve payment attempts", async () => {
    const attempts = [{ id: "payment-123", status: "FAILED" }];

    const repository = {
      findPaymentAttempts: vi.fn().mockResolvedValue(attempts),
    } as unknown as PaymentRepository;

    const service = new PaymentService(repository);

    const result = await service.getPaymentAttempts("order-123", "user-123");

    expect(repository.findPaymentAttempts).toHaveBeenCalledWith("order-123", "user-123");

    expect(result).toEqual(attempts);
  });

  it("should propagate payment processing errors", async () => {
    const repository = {
      processPayment: vi.fn().mockRejectedValue(new Error("Payment failed")),
    } as unknown as PaymentRepository;

    const service = new PaymentService(repository);

    await expect(
      service.processPayment("order-123", "user-123", "key-123", "FAILURE"),
    ).rejects.toThrow("Payment failed");
  });
});
