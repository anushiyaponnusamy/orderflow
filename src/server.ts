import { createServer } from "node:http";

import app from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { prisma } from "./config/database.js";
import { initializeSocketServer } from "./socket/socket.js";

const server = createServer(app);

const io = initializeSocketServer(server);

server.listen(env.PORT, () => {
  logger.info({ port: env.PORT }, "OrderFlow API and Socket.IO started successfully");
});

async function shutdown(signal: string) {
  logger.info({ signal }, "Shutting down OrderFlow");

  io.close(() => {
    void (async () => {
      try {
        await prisma.$disconnect();

        logger.info("Database disconnected successfully");
        process.exit(0);
      } catch (error) {
        logger.error({ err: error }, "Shutdown failed");
        process.exit(1);
      }
    })();
  });
}

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});
