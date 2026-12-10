import { createServer } from "node:http";

import app from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { prisma } from "./config/database.js";
import { redisConnection } from "./config/redis.js";
import { orderNotificationQueue } from "./queues/order-notification.queue.js";
import { initializeSocketServer } from "./socket/socket.js";

const server = createServer(app);

const io = initializeSocketServer(server);

server.listen(env.PORT, () => {
  logger.info({ port: env.PORT }, "OrderFlow API and Socket.IO started successfully");
});

let isShuttingDown = false;

async function shutdown(signal: string) {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;

  logger.info({ signal }, "Shutting down OrderFlow");

  try {
    // Close Socket.IO and stop accepting new HTTP connections.
    await new Promise<void>((resolve, reject) => {
      io.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });

    // Close the BullMQ queue before disconnecting Redis.
    await orderNotificationQueue.close();

    // Close Redis and PostgreSQL connections.
    await redisConnection.quit();
    await prisma.$disconnect();

    logger.info("OrderFlow shut down successfully");
    process.exit(0);
  } catch (error) {
    logger.error({ err: error }, "OrderFlow shutdown failed");
    process.exit(1);
  }
}

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});
