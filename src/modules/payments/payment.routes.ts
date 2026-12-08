import { Router } from "express";

import { validate } from "../../common/middleware/validate.middleware.js";
import { prisma } from "../../config/database.js";
import { authenticate } from "../../middleware/auth.middleware.js";

import { PaymentRepository } from "./payment.repository.js";
import { PaymentService } from "./payment.service.js";
import { PaymentController } from "./payment.controller.js";
import { processPaymentSchema } from "./payment.validation.js";

const router = Router();

const paymentRepository = new PaymentRepository(prisma);
const paymentService = new PaymentService(paymentRepository);
const paymentController = new PaymentController(paymentService);

router.use(authenticate);

router.post("/:id/pay", validate(processPaymentSchema), paymentController.processPayment);

// The history route needs only the order ID.
// Reuse the params validation from the existing order validation schema.
import { getOrderByIdSchema } from "../orders/order.validation.js";

router.get(
  "/:id/payments",
  validate(getOrderByIdSchema),
  paymentController.getPaymentAttempts,
);

export default router;
