import app from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { prisma } from "./config/database.js";

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT }, "OrderFlow API started successfully");
});

async function shutdown(signal: string) {
  logger.info({ signal }, "Shutting down OrderFlow");

  server.close(async () => {
    try {
      await prisma.$disconnect();
      logger.info("Database disconnected successfully");
      process.exit(0);
    } catch (error) {
      logger.error({ err: error }, "Shutdown failed");
      process.exit(1);
    }
  });
}

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});
