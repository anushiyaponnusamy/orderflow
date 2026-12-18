import { Router } from "express";

import { validate } from "../../common/middleware/validate.middleware.js";
import { prisma } from "../../config/database.js";
import { authenticate } from "../../middleware/auth.middleware.js";
import { PaymentController } from "./payment.controller.js";
import { PaymentRepository } from "./payment.repository.js";
import { PaymentService } from "./payment.service.js";
import {
  createRazorpayOrderSchema,
  verifyRazorpayPaymentSchema,
} from "./payment.validation.js";
import { getOrderByIdSchema } from "../orders/order.validation.js";

const router = Router();

const paymentRepository = new PaymentRepository(prisma);
const paymentService = new PaymentService(paymentRepository);
const paymentController = new PaymentController(paymentService);

// Public endpoint: Razorpay authenticates this request using its webhook signature.
router.post("/webhook", paymentController.razorpayWebhook);

// Customer endpoints require authentication.
router.use(authenticate);

router.post(
  "/:id/razorpay-order",
  validate(createRazorpayOrderSchema),
  paymentController.createRazorpayOrder,
);

router.post(
  "/:id/verify",
  validate(verifyRazorpayPaymentSchema),
  paymentController.verifyRazorpayPayment,
);

router.get(
  "/:id/payments",
  validate(getOrderByIdSchema),
  paymentController.getPaymentAttempts,
);

export default router;
