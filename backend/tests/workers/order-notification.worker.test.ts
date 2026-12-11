import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  processor: undefined as
    | ((job: {
        id: string;
        data: {
          orderId: string;
          orderNumber: string;
          userId: string;
          email: string;
        };
      }) => Promise<unknown>)
    | undefined,

  constructorCalls: [] as unknown[][],

  workerListeners: [] as Array<{
    event: string;
    listener: (...args: unknown[]) => void;
  }>,

  sendEmail: vi.fn().mockResolvedValue({ id: "email-123" }),

  loggerInfo: vi.fn(),
  loggerError: vi.fn(),
}));

vi.mock("bullmq", () => {
  class MockWorker {
    constructor(
      queueName: string,
      processor: (job: {
        id: string;
        data: {
          orderId: string;
          orderNumber: string;
          userId: string;
          email: string;
        };
      }) => Promise<unknown>,
      options: unknown,
    ) {
      mocks.constructorCalls.push([queueName, processor, options]);
      mocks.processor = processor;
    }

    on(event: string, listener: (...args: unknown[]) => void) {
      mocks.workerListeners.push({ event, listener });
      return this;
    }
  }

  return {
    Worker: MockWorker,
  };
});

vi.mock("../../src/config/redis.js", () => ({
  redisConnection: {},
}));

vi.mock("../../src/config/logger.js", () => ({
  logger: {
    info: mocks.loggerInfo,
    error: mocks.loggerError,
  },
}));

vi.mock("../../src/services/email.service.js", () => ({
  sendOrderConfirmationEmail: mocks.sendEmail,
}));

import type { OrderNotificationJob } from "../../src/queues/order-notification.queue.js";
import { orderNotificationWorker } from "../../src/workers/order-notification.worker.js";

describe("OrderNotificationWorker", () => {
  it("should register with the order-notifications queue", () => {
    expect(mocks.constructorCalls).toHaveLength(1);

    expect(mocks.constructorCalls[0]).toEqual([
      "order-notifications",
      expect.any(Function),
      {
        connection: {},
        concurrency: 5,
      },
    ]);

    expect(orderNotificationWorker).toBeDefined();
  });

  it("should send an order confirmation email successfully", async () => {
    const jobData: OrderNotificationJob = {
      orderId: "order-123",
      orderNumber: "ORD-123",
      userId: "user-123",
      email: "customer@example.com",
    };

    const processor = mocks.processor;

    expect(processor).toBeDefined();

    const result = await processor!({
      id: "job-123",
      data: jobData,
    });

    expect(mocks.sendEmail).toHaveBeenCalledWith({
      orderId: "order-123",
      orderNumber: "ORD-123",
      email: "customer@example.com",
    });

    expect(result).toEqual({
      success: true,
      orderId: "order-123",
      notificationType: "ORDER_CONFIRMATION",
      message: "Order notification email sent successfully",
    });
  });

  it("should propagate email sending errors for BullMQ retries", async () => {
    const emailError = new Error("Resend API request failed");

    mocks.sendEmail.mockRejectedValueOnce(emailError);

    const processor = mocks.processor;

    await expect(
      processor!({
        id: "job-124",
        data: {
          orderId: "order-124",
          orderNumber: "ORD-124",
          userId: "user-124",
          email: "customer@example.com",
        },
      }),
    ).rejects.toThrow("Resend API request failed");
  });

  it("should register worker event listeners", () => {
    expect(mocks.workerListeners.map(({ event }) => event)).toEqual([
      "completed",
      "failed",
      "error",
    ]);
  });

  it("should log completed jobs", () => {
    const completedListener = mocks.workerListeners.find(
      ({ event }) => event === "completed",
    )?.listener;

    expect(completedListener).toBeDefined();

    const result = {
      success: true,
      orderId: "order-123",
    };

    completedListener!({ id: "job-123" }, result);

    expect(mocks.loggerInfo).toHaveBeenCalledWith(
      {
        jobId: "job-123",
        result,
      },
      "Order notification job completed",
    );
  });

  it("should log failed jobs", () => {
    const failedListener = mocks.workerListeners.find(
      ({ event }) => event === "failed",
    )?.listener;

    expect(failedListener).toBeDefined();

    const error = new Error("Notification failed");

    failedListener!({ id: "job-123" }, error);

    expect(mocks.loggerError).toHaveBeenCalledWith(
      {
        jobId: "job-123",
        err: error,
      },
      "Order notification job failed",
    );
  });

  it("should log worker errors", () => {
    const errorListener = mocks.workerListeners.find(
      ({ event }) => event === "error",
    )?.listener;

    expect(errorListener).toBeDefined();

    const error = new Error("Redis connection failed");

    errorListener!(error);

    expect(mocks.loggerError).toHaveBeenCalledWith(
      { err: error },
      "Order notification worker error",
    );
  });
});
