import { beforeEach, describe, expect, it, vi } from "vitest";

const { webhookSecret } = vi.hoisted(() => ({
  webhookSecret: "test_webhook_secret",
}));

vi.mock("../../../src/config/env.js", () => ({
  env: {
    RAZORPAY_KEY_ID: "test_key_id",
    RAZORPAY_KEY_SECRET: "test_key_secret",
    RAZORPAY_WEBHOOK_SECRET: webhookSecret,
  },
}));

import crypto from "node:crypto";
import { PaymentService } from "../../../src/modules/payments/payment.service.js";

describe("PaymentService", () => {
  let repository: {
    findPaymentAttempts: ReturnType<typeof vi.fn>;
    recordWebhookEvent: ReturnType<typeof vi.fn>;
    deleteWebhookEvent: ReturnType<typeof vi.fn>;
    findAttemptByProviderReference: ReturnType<typeof vi.fn>;
    confirmRazorpayPayment: ReturnType<typeof vi.fn>;
    markRazorpayPaymentFailed: ReturnType<typeof vi.fn>;
  };

  let service: PaymentService;

  beforeEach(() => {
    vi.clearAllMocks();

    repository = {
      findPaymentAttempts: vi.fn(),
      recordWebhookEvent: vi.fn().mockResolvedValue(undefined),
      deleteWebhookEvent: vi.fn().mockResolvedValue(undefined),
      findAttemptByProviderReference: vi.fn(),
      confirmRazorpayPayment: vi.fn(),
      markRazorpayPaymentFailed: vi.fn(),
    };

    service = Object.assign(Object.create(PaymentService.prototype), {
      paymentRepository: repository,
    }) as PaymentService;
  });

  const createWebhookRequest = (
    event: string,
    payment: {
      id?: string;
      order_id?: string;
      error_description?: string;
      error_reason?: string;
    },
  ) => {
    const body = {
      event,
      payload: {
        payment: {
          entity: payment,
        },
      },
    };

    const rawBody = Buffer.from(JSON.stringify(body));

    const signature = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody)
      .digest("hex");

    return {
      body,
      rawBody,
      signature,
      eventId: "event-123",
    };
  };

  it("should retrieve payment attempts through the repository", async () => {
    const attempts = [{ id: "payment-123", status: "PENDING" }];

    repository.findPaymentAttempts.mockResolvedValue(attempts);

    const result = await service.getPaymentAttempts("order-123", "user-123");

    expect(repository.findPaymentAttempts).toHaveBeenCalledWith("order-123", "user-123");
    expect(result).toEqual(attempts);
  });

  it("should propagate repository errors", async () => {
    repository.findPaymentAttempts.mockRejectedValue(new Error("Payment history failed"));

    await expect(service.getPaymentAttempts("order-123", "user-123")).rejects.toThrow(
      "Payment history failed",
    );
  });

  it("should process a valid payment.captured webhook", async () => {
    const request = createWebhookRequest("payment.captured", {
      id: "pay-123",
      order_id: "razorpay-order-123",
    });

    repository.findAttemptByProviderReference.mockResolvedValue({
      id: "attempt-123",
      orderId: "order-123",
    });

    const result = await service.handleRazorpayWebhook(
      request.rawBody,
      request.signature,
      request.eventId,
      request.body,
    );

    expect(repository.recordWebhookEvent).toHaveBeenCalledWith(
      "event-123",
      "payment.captured",
    );

    expect(repository.findAttemptByProviderReference).toHaveBeenCalledWith(
      "razorpay-order-123",
    );

    expect(repository.confirmRazorpayPayment).toHaveBeenCalledWith(
      "order-123",
      "razorpay-order-123",
      "pay-123",
    );

    expect(result).toEqual({
      received: true,
      processed: true,
    });
  });

  it("should process a valid payment.failed webhook", async () => {
    const request = createWebhookRequest("payment.failed", {
      id: "pay-123",
      order_id: "razorpay-order-123",
      error_description: "Insufficient funds",
    });

    const result = await service.handleRazorpayWebhook(
      request.rawBody,
      request.signature,
      request.eventId,
      request.body,
    );

    expect(repository.markRazorpayPaymentFailed).toHaveBeenCalledWith(
      "razorpay-order-123",
      "pay-123",
      "Insufficient funds",
    );

    expect(result).toEqual({
      received: true,
      processed: true,
    });
  });

  it("should use error_reason when error_description is unavailable", async () => {
    const request = createWebhookRequest("payment.failed", {
      id: "pay-123",
      order_id: "razorpay-order-123",
      error_reason: "PAYMENT_DECLINED",
    });

    await service.handleRazorpayWebhook(
      request.rawBody,
      request.signature,
      request.eventId,
      request.body,
    );

    expect(repository.markRazorpayPaymentFailed).toHaveBeenCalledWith(
      "razorpay-order-123",
      "pay-123",
      "PAYMENT_DECLINED",
    );
  });

  it("should use a default failure reason when Razorpay provides none", async () => {
    const request = createWebhookRequest("payment.failed", {
      id: "pay-123",
      order_id: "razorpay-order-123",
    });

    await service.handleRazorpayWebhook(
      request.rawBody,
      request.signature,
      request.eventId,
      request.body,
    );

    expect(repository.markRazorpayPaymentFailed).toHaveBeenCalledWith(
      "razorpay-order-123",
      "pay-123",
      "Payment failed",
    );
  });

  it("should reject an invalid webhook signature", async () => {
    const request = createWebhookRequest("payment.captured", {
      id: "pay-123",
      order_id: "razorpay-order-123",
    });

    await expect(
      service.handleRazorpayWebhook(
        request.rawBody,
        "invalid-signature",
        request.eventId,
        request.body,
      ),
    ).rejects.toThrow("Invalid Razorpay webhook signature");

    expect(repository.recordWebhookEvent).not.toHaveBeenCalled();
  });

  it("should reject a missing event ID", async () => {
    const request = createWebhookRequest("payment.captured", {
      id: "pay-123",
      order_id: "razorpay-order-123",
    });

    await expect(
      service.handleRazorpayWebhook(request.rawBody, request.signature, "", request.body),
    ).rejects.toThrow("Invalid Razorpay webhook request");
  });

  it("should reject a missing signature", async () => {
    const request = createWebhookRequest("payment.captured", {
      id: "pay-123",
      order_id: "razorpay-order-123",
    });

    await expect(
      service.handleRazorpayWebhook(request.rawBody, "", request.eventId, request.body),
    ).rejects.toThrow("Invalid Razorpay webhook request");
  });

  it("should reject an empty raw body", async () => {
    const request = createWebhookRequest("payment.captured", {
      id: "pay-123",
      order_id: "razorpay-order-123",
    });

    await expect(
      service.handleRazorpayWebhook(
        Buffer.from(""),
        request.signature,
        request.eventId,
        request.body,
      ),
    ).rejects.toThrow("Invalid Razorpay webhook request");
  });

  it("should reject an invalid webhook payload", async () => {
    const body = {
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay-123",
          },
        },
      },
    };

    const rawBody = Buffer.from(JSON.stringify(body));

    const signature = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody)
      .digest("hex");

    await expect(
      service.handleRazorpayWebhook(rawBody, signature, "event-123", body),
    ).rejects.toThrow("Invalid Razorpay webhook payload");

    expect(repository.recordWebhookEvent).not.toHaveBeenCalled();
  });

  it("should ignore unrelated webhook events", async () => {
    const request = createWebhookRequest("order.paid", {
      id: "pay-123",
      order_id: "razorpay-order-123",
    });

    const result = await service.handleRazorpayWebhook(
      request.rawBody,
      request.signature,
      request.eventId,
      request.body,
    );

    expect(result).toEqual({
      received: true,
      ignored: true,
    });

    expect(repository.recordWebhookEvent).not.toHaveBeenCalled();
  });

  it("should return duplicate when the webhook event already exists", async () => {
    const request = createWebhookRequest("payment.captured", {
      id: "pay-123",
      order_id: "razorpay-order-123",
    });

    repository.recordWebhookEvent.mockRejectedValue({
      code: "P2002",
    });

    const result = await service.handleRazorpayWebhook(
      request.rawBody,
      request.signature,
      request.eventId,
      request.body,
    );

    expect(result).toEqual({
      received: true,
      duplicate: true,
    });

    expect(repository.confirmRazorpayPayment).not.toHaveBeenCalled();
  });

  it("should reject a captured webhook when the payment attempt is missing", async () => {
    const request = createWebhookRequest("payment.captured", {
      id: "pay-123",
      order_id: "razorpay-order-123",
    });

    repository.findAttemptByProviderReference.mockResolvedValue(null);

    await expect(
      service.handleRazorpayWebhook(
        request.rawBody,
        request.signature,
        request.eventId,
        request.body,
      ),
    ).rejects.toThrow("Payment attempt not found");

    expect(repository.deleteWebhookEvent).toHaveBeenCalledWith("event-123");
  });

  it("should delete the webhook event record when processing fails", async () => {
    const request = createWebhookRequest("payment.captured", {
      id: "pay-123",
      order_id: "razorpay-order-123",
    });

    repository.findAttemptByProviderReference.mockResolvedValue({
      id: "attempt-123",
      orderId: "order-123",
    });

    repository.confirmRazorpayPayment.mockRejectedValue(
      new Error("Payment confirmation failed"),
    );

    await expect(
      service.handleRazorpayWebhook(
        request.rawBody,
        request.signature,
        request.eventId,
        request.body,
      ),
    ).rejects.toThrow("Payment confirmation failed");

    expect(repository.deleteWebhookEvent).toHaveBeenCalledWith("event-123");
  });

  it("should propagate errors when recording the webhook event fails", async () => {
    const request = createWebhookRequest("payment.captured", {
      id: "pay-123",
      order_id: "razorpay-order-123",
    });

    repository.recordWebhookEvent.mockRejectedValue(new Error("Database unavailable"));

    await expect(
      service.handleRazorpayWebhook(
        request.rawBody,
        request.signature,
        request.eventId,
        request.body,
      ),
    ).rejects.toThrow("Database unavailable");

    expect(repository.deleteWebhookEvent).not.toHaveBeenCalled();
  });
});
