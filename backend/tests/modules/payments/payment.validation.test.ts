import { describe, it, expect } from "vitest";

import { processPaymentSchema } from "../../../src/modules/payments/payment.validation.js";

describe("Payment Validation", () => {
  const validInput = {
    params: {
      id: "123e4567-e89b-42d3-a456-426614174000",
    },
    headers: {
      "idempotency-key": "123e4567-e89b-42d3-a456-426614174001",
    },
    body: {
      outcome: "SUCCESS",
    },
  };

  it("should accept a valid payment request", () => {
    expect(processPaymentSchema.safeParse(validInput).success).toBe(true);
  });

  it("should reject an invalid order ID", () => {
    expect(
      processPaymentSchema.safeParse({
        ...validInput,
        params: { id: "invalid" },
      }).success,
    ).toBe(false);
  });

  it("should reject a missing idempotency key", () => {
    expect(
      processPaymentSchema.safeParse({
        ...validInput,
        headers: {},
      }).success,
    ).toBe(false);
  });

  it("should reject an invalid payment outcome", () => {
    expect(
      processPaymentSchema.safeParse({
        ...validInput,
        body: { outcome: "UNKNOWN" },
      }).success,
    ).toBe(false);
  });
});
