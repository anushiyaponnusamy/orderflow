import { Queue } from "bullmq";

import { redisConnection } from "../config/redis.js";

export interface OrderConfirmationJob {
  type?: "ORDER_CONFIRMATION";
  orderId: string;
  orderNumber: string;
  userId: string;
  email: string;
}

export interface OrderStatusUpdateJob {
  type: "ORDER_STATUS_UPDATE";
  orderId: string;
  orderNumber: string;
  userId: string;
  email: string;
  status: "CONFIRMED" | "PROCESSING" | "SHIPPED" | "DELIVERED";
}

export type OrderNotificationJob = OrderConfirmationJob | OrderStatusUpdateJob;

export const orderNotificationQueue = new Queue<OrderNotificationJob>(
  "order-notifications",
  {
    connection: redisConnection,
    defaultJobOptions: {
      attempts: 3,
      backoff: {
        type: "exponential",
        delay: 1000,
      },
      removeOnComplete: {
        age: 24 * 60 * 60,
        count: 1000,
      },
      removeOnFail: false,
    },
  },
);
