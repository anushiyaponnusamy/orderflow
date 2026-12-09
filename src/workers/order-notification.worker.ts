
import { Worker } from "bullmq";

import { logger } from "../config/logger.js";
import { redisConnection } from "../config/redis.js";
import {
  sendOrderConfirmationEmail,
  sendOrderStatusUpdateEmail,
} from "../services/email.service.js";
import type { OrderNotificationJob } from "../queues/order-notification.queue.js";

export const orderNotificationWorker = new Worker<OrderNotificationJob>(
  "order-notifications",
  async (job) => {
    const notification = job.data;

    logger.info(
      {
        jobId: job.id,
        orderId: notification.orderId,
        orderNumber: notification.orderNumber,
        userId: notification.userId,
        notificationType: notification.type ?? "ORDER_CONFIRMATION",
      },
      "Processing order notification job",
    );

    let emailResult;

    if (notification.type === "ORDER_STATUS_UPDATE") {
      emailResult = await sendOrderStatusUpdateEmail({
        orderId: notification.orderId,
        orderNumber: notification.orderNumber,
        email: notification.email,
        status: notification.status,
      });
    } else {
      emailResult = await sendOrderConfirmationEmail({
        orderId: notification.orderId,
        orderNumber: notification.orderNumber,
        email: notification.email,
      });
    }

    logger.info(
      {
        jobId: job.id,
        orderId: notification.orderId,
        emailId: emailResult?.id,
      },
      "Order notification email sent successfully",
    );

    return {
      success: true,
      orderId: notification.orderId,
      notificationType: notification.type ?? "ORDER_CONFIRMATION",
      message: "Order notification email sent successfully",
    };
  },
  {
    connection: redisConnection,
    concurrency: 5,
  },
);

orderNotificationWorker.on("completed", (job, result) => {
  logger.info(
    {
      jobId: job.id,
      result,
    },
    "Order notification job completed",
  );
});

orderNotificationWorker.on("failed", (job, error) => {
  logger.error(
    {
      jobId: job?.id,
      err: error,
    },
    "Order notification job failed",
  );
});

orderNotificationWorker.on("error", (error) => {
  logger.error({ err: error }, "Order notification worker error");
});
