
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findMany: vi.fn(),
  updateMany: vi.fn(),
  update: vi.fn(),
  queueAdd: vi.fn(),
  loggerInfo: vi.fn(),
  loggerError: vi.fn(),
}));

vi.mock("../../src/config/database.js", () => ({
  prisma: {
    outboxEvent: {
      findMany: mocks.findMany,
      updateMany: mocks.updateMany,
      update: mocks.update,
    },
  },
}));

vi.mock("../../src/config/logger.js", () => ({
  logger: {
    info: mocks.loggerInfo,
    error: mocks.loggerError,
  },
}));

vi.mock("../../src/queues/order-notification.queue.js", () => ({
  orderNotificationQueue: {
    add: mocks.queueAdd,
  },
}));

import {
  OutboxEventStatus,
  OutboxEventType,
} from "../../generated/prisma/client.js";

import { processOutboxBatch } from "../../src/workers/outbox.worker.js";

const validEvent = {
  id: "event-123",
  eventType: OutboxEventType.ORDER_STATUS_UPDATE,
  eventStatus: OutboxEventStatus.PENDING,
  aggregateType: "ORDER",
  aggregateId: "order-123",
  payload: {
    type: "ORDER_STATUS_UPDATE",
    orderId: "order-123",
    orderNumber: "ORD-123",
    userId: "user-123",
    email: "customer@example.com",
    status: "PROCESSING",
  },
  attempts: 0,
  maxAttempts: 5,
  availableAt: new Date(),
  lockedAt: null,
  processedAt: null,
  lastError: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe("OutboxWorker", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.findMany.mockResolvedValue([]);
    mocks.updateMany.mockResolvedValue({ count: 0 });
    mocks.update.mockResolvedValue({});
    mocks.queueAdd.mockResolvedValue({ id: "job-123" });
  });

  it("should publish a pending event successfully", async () => {
    mocks.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([validEvent]);

    mocks.updateMany.mockResolvedValueOnce({ count: 1 });

    await processOutboxBatch();

    expect(mocks.queueAdd).toHaveBeenCalledWith(
      "outbox-notification",
      validEvent.payload,
      {
        jobId: "outbox-event-123",
      },
    );

    expect(mocks.update).toHaveBeenCalledWith({
      where: {
        id: "event-123",
      },
      data: {
        eventStatus: OutboxEventStatus.PROCESSED,
        processedAt: expect.any(Date),
        lockedAt: null,
        lastError: null,
      },
    });

    expect(mocks.loggerInfo).toHaveBeenCalledWith(
      {
        outboxEventId: "event-123",
        eventType: OutboxEventType.ORDER_STATUS_UPDATE,
      },
      "Outbox event published to notification queue",
    );
  });

  it("should schedule a retry when queue publishing fails", async () => {
    const publishError = new Error("Redis connection failed");

    mocks.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([validEvent]);

    mocks.updateMany.mockResolvedValueOnce({ count: 1 });

    mocks.queueAdd.mockRejectedValueOnce(publishError);

    await processOutboxBatch();

    expect(mocks.update).toHaveBeenCalledWith({
      where: {
        id: "event-123",
      },
      data: expect.objectContaining({
        eventStatus: OutboxEventStatus.PENDING,
        availableAt: expect.any(Date),
        lockedAt: null,
        lastError: "Redis connection failed",
      }),
    });

    expect(mocks.loggerError).toHaveBeenCalledWith(
      expect.objectContaining({
        outboxEventId: "event-123",
        attempt: 1,
        maxAttempts: 5,
        err: publishError,
      }),
      "Outbox event publishing failed; retry scheduled",
    );
  });

  it("should mark an event FAILED after reaching maximum attempts", async () => {
    const exhaustedEvent = {
      ...validEvent,
      attempts: 4,
      maxAttempts: 5,
    };

    mocks.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([exhaustedEvent]);

    mocks.updateMany.mockResolvedValueOnce({ count: 1 });

    mocks.queueAdd.mockRejectedValueOnce(
      new Error("Notification queue unavailable"),
    );

    await processOutboxBatch();

    expect(mocks.update).toHaveBeenCalledWith({
      where: {
        id: "event-123",
      },
      data: expect.objectContaining({
        eventStatus: OutboxEventStatus.FAILED,
        lockedAt: null,
        lastError: "Notification queue unavailable",
      }),
    });

    expect(mocks.loggerError).toHaveBeenCalledWith(
      expect.objectContaining({
        attempt: 5,
        maxAttempts: 5,
      }),
      "Outbox event permanently failed",
    );
  });

  it("should not publish an event that another processor already claimed", async () => {
    mocks.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([validEvent]);

    mocks.updateMany.mockResolvedValueOnce({ count: 0 });

    await processOutboxBatch();

    expect(mocks.queueAdd).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("should retry an event with an invalid payload", async () => {
    const invalidEvent = {
      ...validEvent,
      payload: {
        orderId: "order-123",
        orderNumber: "ORD-123",
        userId: "user-123",
        email: "invalid-email",
        status: "PROCESSING",
      },
    };

    mocks.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([invalidEvent]);

    mocks.updateMany.mockResolvedValueOnce({ count: 1 });

    await processOutboxBatch();

    expect(mocks.queueAdd).not.toHaveBeenCalled();

    expect(mocks.update).toHaveBeenCalledWith({
      where: {
        id: "event-123",
      },
      data: expect.objectContaining({
        eventStatus: OutboxEventStatus.PENDING,
        lockedAt: null,
        lastError: expect.any(String),
      }),
    });
  });

  it("should recover stale PROCESSING events", async () => {
    const staleEvent = {
      ...validEvent,
      eventStatus: OutboxEventStatus.PROCESSING,
      attempts: 2,
      lockedAt: new Date(Date.now() - 10 * 60 * 1000),
    };

    mocks.findMany
      .mockResolvedValueOnce([staleEvent])
      .mockResolvedValueOnce([]);

    mocks.updateMany.mockResolvedValueOnce({ count: 1 });

    await processOutboxBatch();

    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: {
        id: "event-123",
        eventStatus: OutboxEventStatus.PROCESSING,
        lockedAt: {
          lt: expect.any(Date),
        },
      },
      data: {
        eventStatus: OutboxEventStatus.PENDING,
        lockedAt: null,
        availableAt: expect.any(Date),
      },
    });
  });

  it("should mark stale events FAILED when maximum attempts are exhausted", async () => {
    const staleEvent = {
      ...validEvent,
      eventStatus: OutboxEventStatus.PROCESSING,
      attempts: 5,
      maxAttempts: 5,
      lockedAt: new Date(Date.now() - 10 * 60 * 1000),
    };

    mocks.findMany
      .mockResolvedValueOnce([staleEvent])
      .mockResolvedValueOnce([]);

    mocks.updateMany.mockResolvedValueOnce({ count: 1 });

    await processOutboxBatch();

    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: {
        id: "event-123",
        eventStatus: OutboxEventStatus.PROCESSING,
        lockedAt: {
          lt: expect.any(Date),
        },
      },
      data: {
        eventStatus: OutboxEventStatus.FAILED,
        lockedAt: null,
        availableAt: expect.any(Date),
        lastError:
          "Maximum attempts reached after stale processing lock expired",
      },
    });
  });

  it("should reuse the same BullMQ job ID after a publishing interruption", async () => {
    const recoveredEvent = {
      ...validEvent,
      eventStatus: OutboxEventStatus.PROCESSING,
      attempts: 1,
      lockedAt: new Date(Date.now() - 10 * 60 * 1000),
    };

    mocks.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([validEvent])
      .mockResolvedValueOnce([recoveredEvent])
      .mockResolvedValueOnce([recoveredEvent]);

    mocks.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 1 });

    // First processing: queue publishing succeeds, but database updates fail.
    // Second processing: the stale event is recovered and published again.
    mocks.update
      .mockRejectedValueOnce(new Error("Database unavailable"))
      .mockRejectedValueOnce(new Error("Database unavailable"))
      .mockResolvedValueOnce({});

    await expect(processOutboxBatch()).rejects.toThrow(
      "Database unavailable",
    );

    await processOutboxBatch();

    expect(mocks.queueAdd).toHaveBeenCalledTimes(2);

    expect(mocks.queueAdd.mock.calls[0]?.[2]).toEqual({
      jobId: "outbox-event-123",
    });

    expect(mocks.queueAdd.mock.calls[1]?.[2]).toEqual({
      jobId: "outbox-event-123",
    });
  });
});
