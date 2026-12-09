import { Resend } from "resend";

import { env } from "../config/env.js";

const resend = new Resend(env.RESEND_API_KEY);

export interface OrderConfirmationEmail {
  orderId: string;
  orderNumber: string;
  email: string;
}

export interface OrderStatusUpdateEmail {
  orderId: string;
  orderNumber: string;
  email: string;
  status: "CONFIRMED" | "PROCESSING" | "SHIPPED" | "DELIVERED";
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export async function sendOrderConfirmationEmail(details: OrderConfirmationEmail) {
  const orderNumber = escapeHtml(details.orderNumber);

  const { data, error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to: details.email,
    subject: `Order Confirmation - ${details.orderNumber}`,
    html: `
      <div>
        <h1>Thank you for your order!</h1>
        <p>Your order has been successfully placed.</p>
        <p><strong>Order Number:</strong> ${orderNumber}</p>
        <p>We will notify you when your order status changes.</p>
        <p>Thank you for shopping with OrderFlow.</p>
      </div>
    `,
    text: `
Thank you for your order!

Your order has been successfully placed.

Order Number: ${details.orderNumber}

We will notify you when your order status changes.

Thank you for shopping with OrderFlow.
    `,
  });

  if (error) {
    throw new Error(`Failed to send order confirmation email: ${error.message}`);
  }

  return data;
}

export async function sendOrderStatusUpdateEmail(details: OrderStatusUpdateEmail) {
  const orderNumber = escapeHtml(details.orderNumber);

  const statusMessages = {
    CONFIRMED: "Your order has been confirmed.",
    PROCESSING: "Your order is now being processed.",
    SHIPPED: "Great news! Your order has been shipped.",
    DELIVERED: "Your order has been successfully delivered.",
  };

  const message = statusMessages[details.status];

  const { data, error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to: details.email,
    subject: `Order ${details.status.toLowerCase()} - ${details.orderNumber}`,
    html: `
      <div>
        <h1>Order Status Update</h1>
        <p>${message}</p>
        <p><strong>Order Number:</strong> ${orderNumber}</p>
        <p><strong>Current Status:</strong> ${details.status}</p>
        <p>Thank you for shopping with OrderFlow.</p>
      </div>
    `,
    text: `
Order Status Update

${message}

Order Number: ${details.orderNumber}

Current Status: ${details.status}

Thank you for shopping with OrderFlow.
    `,
  });

  if (error) {
    throw new Error(`Failed to send order status email: ${error.message}`);
  }

  return data;
}
