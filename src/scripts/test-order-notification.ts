import { randomUUID } from "node:crypto";

import { redisConnection } from "../config/redis.js";
import { logger } from "../config/logger.js";
import { orderNotificationQueue } from "../queues/order-notification.queue.js";

async function main() {
  const testId = randomUUID();

  try {
    const job = await orderNotificationQueue.add(
      "order-confirmation",
      {
        orderId: `test-order-${testId}`,
        orderNumber: `ORD-TEST-${testId}`,
        userId: "test-user-123",
        email: "test@example.com",
      },
      {
        jobId: `manual-test-${testId}`,
      },
    );

    logger.info(
      { jobId: job.id, orderId: job.data.orderId },
      "Test notification job added successfully",
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to add test notification job");
    process.exitCode = 1;
  } finally {
    await orderNotificationQueue.close();
    await redisConnection.quit();
  }
}

void main();
