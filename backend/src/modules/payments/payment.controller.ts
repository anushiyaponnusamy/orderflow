import type { RequestHandler } from "express";
import type { PaymentService } from "./payment.service.js";
import type {
  CreateRazorpayOrderInput,
  VerifyRazorpayPaymentInput,
} from "./payment.validation.js";

export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  createRazorpayOrder: RequestHandler = async (req, res) => {
    const { params, headers } = res.locals.validated as CreateRazorpayOrderInput;

    const payment = await this.paymentService.createRazorpayOrder(
      params.id,
      req.user!.userId,
      headers["idempotency-key"],
    );

    res.status(201).json({
      success: true,
      message: "Razorpay order created successfully",
      data: payment,
    });
  };

  verifyRazorpayPayment: RequestHandler = async (_req, res) => {
    const { params, body } = res.locals.validated as VerifyRazorpayPaymentInput;

    const payment = await this.paymentService.verifyRazorpayPayment(
      params.id,
      body.razorpay_order_id,
      body.razorpay_payment_id,
      body.razorpay_signature,
    );

    res.status(200).json({
      success: true,
      message: "Payment verified successfully",
      data: payment,
    });
  };

  razorpayWebhook: RequestHandler = async (req, res) => {
    const rawBody = (req as typeof req & { rawBody?: Buffer }).rawBody;

    if (!rawBody) {
      res.status(400).json({
        success: false,
        message: "Webhook request body is missing",
      });
      return;
    }

    const signature = req.header("x-razorpay-signature") || "";
    const eventId = req.header("x-razorpay-event-id") || "";

    const result = await this.paymentService.handleRazorpayWebhook(
      rawBody,
      signature,
      eventId,
      req.body,
    );

    res.status(200).json({
      success: true,
      message: "Razorpay webhook received",
      data: result,
    });
  };

  getPaymentAttempts: RequestHandler = async (req, res) => {
    const { params } = res.locals.validated as {
      params: { id: string };
    };

    const payments = await this.paymentService.getPaymentAttempts(
      params.id,
      req.user!.userId,
    );

    res.status(200).json({
      success: true,
      message: "Payment history retrieved successfully",
      data: payments,
    });
  };
}
