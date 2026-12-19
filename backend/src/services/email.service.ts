import emailjs from "@emailjs/nodejs";

import { env } from "../config/env.js";

export interface OrderConfirmationEmail {
  orderId: string;
  orderNumber: string;
  email: string;
  customerName?: string;
}

export interface OrderStatusUpdateEmail {
  orderId: string;
  orderNumber: string;
  email: string;
  status: "CONFIRMED" | "PROCESSING" | "SHIPPED" | "DELIVERED";
  customerName?: string;
}

function validateEmailConfig() {
  const requiredConfig = {
    EMAILJS_SERVICE_ID: env.EMAILJS_SERVICE_ID,
    EMAILJS_PUBLIC_KEY: env.EMAILJS_PUBLIC_KEY,
    EMAILJS_PRIVATE_KEY: env.EMAILJS_PRIVATE_KEY,
    EMAILJS_ORDER_CONFIRMATION_TEMPLATE_ID: env.EMAILJS_ORDER_CONFIRMATION_TEMPLATE_ID,
    EMAILJS_ORDER_STATUS_TEMPLATE_ID: env.EMAILJS_ORDER_STATUS_TEMPLATE_ID,
  };

  for (const [key, value] of Object.entries(requiredConfig)) {
    if (!value) {
      throw new Error(`${key} is missing from environment configuration`);
    }
  }

  return requiredConfig as {
    EMAILJS_SERVICE_ID: string;
    EMAILJS_PUBLIC_KEY: string;
    EMAILJS_PRIVATE_KEY: string;
    EMAILJS_ORDER_CONFIRMATION_TEMPLATE_ID: string;
    EMAILJS_ORDER_STATUS_TEMPLATE_ID: string;
  };
}

async function sendTemplateEmail(
  templateId: string,
  templateParams: Record<string, string>,
) {
  const config = validateEmailConfig();

  try {
    return await emailjs.send(config.EMAILJS_SERVICE_ID, templateId, templateParams, {
      publicKey: config.EMAILJS_PUBLIC_KEY,
      privateKey: config.EMAILJS_PRIVATE_KEY,
      limitRate: {
        id: "orderflow-email",
        throttle: 1100,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    throw new Error(`EmailJS delivery failed: ${message}`, {
      cause: error,
    });
  }
}

export async function sendOrderConfirmationEmail(details: OrderConfirmationEmail) {
  const config = validateEmailConfig();

  return sendTemplateEmail(config.EMAILJS_ORDER_CONFIRMATION_TEMPLATE_ID, {
    to_email: details.email,
    customer_name: details.customerName ?? "there",
    order_id: details.orderNumber,
  });
}

export async function sendOrderStatusUpdateEmail(details: OrderStatusUpdateEmail) {
  const config = validateEmailConfig();

  const statusMessages = {
    CONFIRMED: "Your order has been confirmed.",
    PROCESSING: "Your order is now being processed.",
    SHIPPED: "Great news! Your order has been shipped.",
    DELIVERED: "Your order has been successfully delivered.",
  };

  return sendTemplateEmail(config.EMAILJS_ORDER_STATUS_TEMPLATE_ID, {
    to_email: details.email,
    customer_name: details.customerName ?? "there",
    order_id: details.orderNumber,
    order_status: details.status,
    status_message: statusMessages[details.status],
  });
}
