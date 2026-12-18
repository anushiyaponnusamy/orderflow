import crypto from "node:crypto";
import Razorpay from "razorpay";
import { env } from "../../config/env.js";
import { AppError } from "../../common/errors/app-error.js";
import type { PaymentRepository } from "./payment.repository.js";

type RazorpayWebhookPayload = {
  payment?: {
    entity?: {
      id?: string;
      order_id?: string;
      error_description?: string;
      error_reason?: string;
    };
  };
};

type RazorpayWebhookBody = {
  event?: string;
  payload?: RazorpayWebhookPayload;
};

export class PaymentService {
  private readonly razorpay: Razorpay;

  constructor(private readonly paymentRepository: PaymentRepository) {
    if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
      throw new Error("Razorpay API credentials are not configured");
    }

    this.razorpay = new Razorpay({
      key_id: env.RAZORPAY_KEY_ID,
      key_secret: env.RAZORPAY_KEY_SECRET,
    });
  }

  async createRazorpayOrder(orderId: string, userId: string, idempotencyKey: string) {
    const order = await this.paymentRepository.getOrderForPayment(orderId, userId);

    const existingAttempt = await this.paymentRepository.findAttemptByIdempotencyKey(
      orderId,
      idempotencyKey,
    );

    if (existingAttempt) {
      if (!existingAttempt.providerReference) {
        throw new AppError(409, "Existing payment attempt has no Razorpay order");
      }

      return {
        keyId: env.RAZORPAY_KEY_ID!,
        razorpayOrderId: existingAttempt.providerReference,
        amount: existingAttempt.amountInPaise,
        currency: "INR",
      };
    }

    const razorpayOrder = await this.razorpay.orders.create({
      amount: order.totalInPaise,
      currency: "INR",
      receipt: `of-${order.id.replaceAll("-", "").slice(0, 24)}`,
      notes: {
        orderId: order.id,
        orderNumber: order.orderNumber,
        userId: order.userId,
      },
    });

    const attempt = await this.paymentRepository.createPendingAttempt(
      order.id,
      idempotencyKey,
      order.totalInPaise,
      razorpayOrder.id,
    );

    return {
      keyId: env.RAZORPAY_KEY_ID!,
      razorpayOrderId: razorpayOrder.id,
      amount: attempt.amountInPaise,
      currency: "INR",
    };
  }

  async verifyRazorpayPayment(
    orderId: string,
    razorpayOrderId: string,
    razorpayPaymentId: string,
    razorpaySignature: string,
  ) {
    const expectedSignature = crypto
      .createHmac("sha256", env.RAZORPAY_KEY_SECRET!)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest();

    const receivedSignature = Buffer.from(razorpaySignature, "hex");

    if (
      receivedSignature.length !== expectedSignature.length ||
      !crypto.timingSafeEqual(expectedSignature, receivedSignature)
    ) {
      throw new AppError(400, "Invalid Razorpay payment signature");
    }

    return this.paymentRepository.confirmRazorpayPayment(
      orderId,
      razorpayOrderId,
      razorpayPaymentId,
    );
  }

  async handleRazorpayWebhook(
    rawBody: Buffer,
    signature: string,
    eventId: string,
    body: RazorpayWebhookBody,
  ) {
    if (!env.RAZORPAY_WEBHOOK_SECRET) {
      throw new AppError(500, "Razorpay webhook secret is not configured");
    }

    if (!eventId || !signature || !rawBody.length) {
      throw new AppError(400, "Invalid Razorpay webhook request");
    }

    const expectedSignature = crypto
      .createHmac("sha256", env.RAZORPAY_WEBHOOK_SECRET)
      .update(rawBody)
      .digest();

    const receivedSignature = Buffer.from(signature, "hex");

    if (
      receivedSignature.length !== expectedSignature.length ||
      !crypto.timingSafeEqual(expectedSignature, receivedSignature)
    ) {
      throw new AppError(400, "Invalid Razorpay webhook signature");
    }

    const eventType = body.event;
    const payment = body.payload?.payment?.entity;

    if (!eventType || !payment?.order_id || !payment.id) {
      throw new AppError(400, "Invalid Razorpay webhook payload");
    }

    if (eventType !== "payment.captured" && eventType !== "payment.failed") {
      return { received: true, ignored: true };
    }

    try {
      await this.paymentRepository.recordWebhookEvent(eventId, eventType);
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2002"
      ) {
        return { received: true, duplicate: true };
      }

      throw error;
    }

    try {
      if (eventType === "payment.captured") {
        const attempt = await this.paymentRepository.findAttemptByProviderReference(
          payment.order_id,
        );

        if (!attempt) {
          throw new AppError(404, "Payment attempt not found");
        }

        await this.paymentRepository.confirmRazorpayPayment(
          attempt.orderId,
          payment.order_id,
          payment.id,
        );
      }

      if (eventType === "payment.failed") {
        await this.paymentRepository.markRazorpayPaymentFailed(
          payment.order_id,
          payment.id,
          payment.error_description || payment.error_reason || "Payment failed",
        );
      }

      return { received: true, processed: true };
    } catch (error) {
      await this.paymentRepository.deleteWebhookEvent(eventId);
      throw error;
    }
  }

  async getPaymentAttempts(orderId: string, userId: string) {
    return this.paymentRepository.findPaymentAttempts(orderId, userId);
  }
}
