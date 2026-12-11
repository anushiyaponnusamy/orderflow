import { Redis } from "ioredis";

import { env } from "./env.js";
import { logger } from "./logger.js";

export const redisConnection = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: true,
});

redisConnection.on("connect", () => {
  logger.info("Redis connection established");
});

redisConnection.on("ready", () => {
  logger.info("Redis is ready to accept commands");
});

redisConnection.on("error", (error: Error) => {
  logger.error({ err: error }, "Redis connection error");
});

redisConnection.on("close", () => {
  logger.warn("Redis connection closed");
});
