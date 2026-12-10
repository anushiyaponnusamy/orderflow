import { z } from "zod";

import { OutboxEventStatus, OutboxEventType } from "../../generated/prisma/client.js";
import { prisma } from "../config/database.js";
import { logger } from "../config/logger.js";
import { orderNotificationQueue } from "../queues/order-notification.queue.js";

const POLL_INTERVAL_MS = 5000;
const BATCH_SIZE = 10;
const LOCK_TIMEOUT_MS = 5 * 60 * 1000;

const orderConfirmationSchema = z.object({
  type: z.literal("ORDER_CONFIRMATION").optional(),
  orderId: z.string(),
  orderNumber: z.string(),
  userId: z.string(),
  email: z.string().email(),
});

const orderStatusUpdateSchema = z.object({
  type: z.literal("ORDER_STATUS_UPDATE"),
  orderId: z.string(),
  orderNumber: z.string(),
  userId: z.string(),
  email: z.string().email(),
  status: z.enum(["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"]),
});

let pollTimer: ReturnType<typeof setInterval> | undefined;
let activeRun: Promise<void> | undefined;
let isStopping = false;

export async function processOutboxBatch(): Promise<void> {
  // Prevent overlapping batches in this process.
  if (activeRun) {
    return activeRun;
  }

  activeRun = processPendingEvents();

  try {
    await activeRun;
  } finally {
    activeRun = undefined;
  }
}

async function processPendingEvents(): Promise<void> {
  const now = new Date();
  const staleLockTime = new Date(now.getTime() - LOCK_TIMEOUT_MS);

  // Find events left PROCESSING by a crashed processor.
  const staleEvents = await prisma.outboxEvent.findMany({
    where: {
      eventStatus: OutboxEventStatus.PROCESSING,
      lockedAt: {
        lt: staleLockTime,
      },
    },
    select: {
      id: true,
      attempts: true,
      maxAttempts: true,
    },
  });

  // Recover each event according to its retry allowance.
  for (const event of staleEvents) {
    const exhausted = event.attempts >= event.maxAttempts;

    await prisma.outboxEvent.updateMany({
      where: {
        id: event.id,
        eventStatus: OutboxEventStatus.PROCESSING,
        lockedAt: {
          lt: staleLockTime,
        },
      },
      data: {
        eventStatus: exhausted ? OutboxEventStatus.FAILED : OutboxEventStatus.PENDING,
        lockedAt: null,
        availableAt: now,
        ...(exhausted
          ? {
              lastError: "Maximum attempts reached after stale processing lock expired",
            }
          : {}),
      },
    });
  }

  const events = await prisma.outboxEvent.findMany({
    where: {
      eventStatus: OutboxEventStatus.PENDING,
      availableAt: {
        lte: now,
      },
    },
    orderBy: {
      createdAt: "asc",
    },
    take: BATCH_SIZE,
  });

  for (const event of events) {
    if (isStopping) {
      break;
    }

    // Claim this event. Only one processor can claim a PENDING event.
    const claim = await prisma.outboxEvent.updateMany({
      where: {
        id: event.id,
        eventStatus: OutboxEventStatus.PENDING,
      },
      data: {
        eventStatus: OutboxEventStatus.PROCESSING,
        lockedAt: new Date(),
        attempts: {
          increment: 1,
        },
      },
    });

    if (claim.count !== 1) {
      continue;
    }

    try {
      let notification;

      if (event.eventType === OutboxEventType.ORDER_STATUS_UPDATE) {
        notification = orderStatusUpdateSchema.parse(event.payload);
      } else if (event.eventType === OutboxEventType.ORDER_CONFIRMATION) {
        notification = orderConfirmationSchema.parse(event.payload);
      } else {
        throw new Error(`Unsupported outbox event type: ${event.eventType}`);
      }

      // Deterministic job ID helps avoid duplicate queue jobs
      // when an event is retried after an interruption.
      await orderNotificationQueue.add("outbox-notification", notification, {
        jobId: `outbox-${event.id}`,
      });

      await prisma.outboxEvent.update({
        where: {
          id: event.id,
        },
        data: {
          eventStatus: OutboxEventStatus.PROCESSED,
          processedAt: new Date(),
          lockedAt: null,
          lastError: null,
        },
      });

      logger.info(
        {
          outboxEventId: event.id,
          eventType: event.eventType,
        },
        "Outbox event published to notification queue",
      );
    } catch (error) {
      const nextAttempt = event.attempts + 1;
      const shouldFail = nextAttempt >= event.maxAttempts;

      const retryDelay = Math.min(1000 * 2 ** (nextAttempt - 1), 60_000);

      await prisma.outboxEvent.update({
        where: {
          id: event.id,
        },
        data: {
          eventStatus: shouldFail ? OutboxEventStatus.FAILED : OutboxEventStatus.PENDING,
          availableAt: shouldFail ? new Date() : new Date(Date.now() + retryDelay),
          lockedAt: null,
          lastError: error instanceof Error ? error.message : String(error),
        },
      });

      logger.error(
        {
          outboxEventId: event.id,
          attempt: nextAttempt,
          maxAttempts: event.maxAttempts,
          err: error,
        },
        shouldFail
          ? "Outbox event permanently failed"
          : "Outbox event publishing failed; retry scheduled",
      );
    }
  }
}

export function startOutboxWorker(): void {
  if (pollTimer) {
    return;
  }

  isStopping = false;

  logger.info("Outbox processor started");

  void processOutboxBatch().catch((error: unknown) => {
    logger.error({ err: error }, "Outbox processing batch failed");
  });

  pollTimer = setInterval(() => {
    void processOutboxBatch().catch((error: unknown) => {
      logger.error({ err: error }, "Outbox processing batch failed");
    });
  }, POLL_INTERVAL_MS);
}

export async function stopOutboxWorker(): Promise<void> {
  isStopping = true;

  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = undefined;
  }

  if (activeRun) {
    await activeRun;
  }

  logger.info("Outbox processor stopped");
}
