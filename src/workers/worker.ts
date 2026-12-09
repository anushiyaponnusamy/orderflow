
import { logger } from "../config/logger.js";
import { prisma } from "../config/database.js";
import { redisConnection } from "../config/redis.js";
import { orderNotificationWorker } from "./order-notification.worker.js";
import {
  startOutboxWorker,
  stopOutboxWorker,
} from "./outbox.worker.js";

logger.info("OrderFlow background worker started");

startOutboxWorker();

let isShuttingDown = false;

async function shutdown(signal: string) {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;

  logger.info({ signal }, "Shutting down background worker");

  try {
    // Stop polling and wait for the active Outbox batch.
    await stopOutboxWorker();

    // Wait for active notification jobs to finish.
    await orderNotificationWorker.close();

    // Close Redis and disconnect PostgreSQL.
    await redisConnection.quit();
    await prisma.$disconnect();

    logger.info("Background worker shut down successfully");
    process.exit(0);
  } catch (error) {
    logger.error({ err: error }, "Background worker shutdown failed");
    process.exit(1);
  }
}

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});
