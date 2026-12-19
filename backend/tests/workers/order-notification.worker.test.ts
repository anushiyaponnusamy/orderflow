import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  processor: undefined as
    | ((job: {
        id: string;
        data: {
          type?: "ORDER_CONFIRMATION" | "ORDER_STATUS_UPDATE";
          orderId: string;
          orderNumber: string;
          userId: string;
          email: string;
          status?: "CONFIRMED" | "PROCESSING" | "SHIPPED" | "DELIVERED";
        };
      }) => Promise<unknown>)
    | undefined,

  constructorCalls: [] as unknown[][],

  workerListeners: [] as Array<{
    event: string;
    listener: (...args: unknown[]) => void;
  }>,

  sendConfirmationEmail: vi.fn().mockResolvedValue({
    status: 200,
    text: "OK",
  }),

  sendStatusEmail: vi.fn().mockResolvedValue({
    status: 200,
    text: "OK",
  }),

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
          type?: "ORDER_CONFIRMATION" | "ORDER_STATUS_UPDATE";
          orderId: string;
          orderNumber: string;
          userId: string;
          email: string;
          status?: "CONFIRMED" | "PROCESSING" | "SHIPPED" | "DELIVERED";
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
  sendOrderConfirmationEmail: mocks.sendConfirmationEmail,
  sendOrderStatusUpdateEmail: mocks.sendStatusEmail,
}));

import type { OrderNotificationJob } from "../../src/queues/order-notification.queue.js";
import { orderNotificationWorker } from "../../src/workers/order-notification.worker.js";

describe("OrderNotificationWorker", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.sendConfirmationEmail.mockResolvedValue({
      status: 200,
      text: "OK",
    });

    mocks.sendStatusEmail.mockResolvedValue({
      status: 200,
      text: "OK",
    });
  });

  it("should register with the order-notifications queue", () => {
    expect(mocks.constructorCalls).toHaveLength(1);

    expect(mocks.constructorCalls[0]).toEqual([
      "order-notifications",
      expect.any(Function),
      {
        connection: {},
        concurrency: 1,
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

    expect(mocks.sendConfirmationEmail).toHaveBeenCalledWith({
      orderId: "order-123",
      orderNumber: "ORD-123",
      email: "customer@example.com",
    });

    expect(mocks.sendStatusEmail).not.toHaveBeenCalled();

    expect(result).toEqual({
      success: true,
      orderId: "order-123",
      notificationType: "ORDER_CONFIRMATION",
      message: "Order notification email sent successfully",
    });
  });

  it("should send an order status update email successfully", async () => {
    const jobData: OrderNotificationJob = {
      type: "ORDER_STATUS_UPDATE",
      orderId: "order-124",
      orderNumber: "ORD-124",
      userId: "user-124",
      email: "customer@example.com",
      status: "SHIPPED",
    };

    const processor = mocks.processor;

    const result = await processor!({
      id: "job-124",
      data: jobData,
    });

    expect(mocks.sendStatusEmail).toHaveBeenCalledWith({
      orderId: "order-124",
      orderNumber: "ORD-124",
      email: "customer@example.com",
      status: "SHIPPED",
    });

    expect(mocks.sendConfirmationEmail).not.toHaveBeenCalled();

    expect(result).toEqual({
      success: true,
      orderId: "order-124",
      notificationType: "ORDER_STATUS_UPDATE",
      message: "Order notification email sent successfully",
    });
  });

  it("should propagate email sending errors for BullMQ retries", async () => {
    const emailError = new Error("EmailJS delivery failed");

    mocks.sendConfirmationEmail.mockRejectedValueOnce(emailError);

    const processor = mocks.processor;

    await expect(
      processor!({
        id: "job-125",
        data: {
          orderId: "order-125",
          orderNumber: "ORD-125",
          userId: "user-125",
          email: "customer@example.com",
        },
      }),
    ).rejects.toThrow("EmailJS delivery failed");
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
