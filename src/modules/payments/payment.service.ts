import type { PaymentRepository, PaymentOutcome } from "./payment.repository.js";

export class PaymentService {
  constructor(private readonly paymentRepository: PaymentRepository) {}

  async processPayment(
    orderId: string,
    userId: string,
    idempotencyKey: string,
    outcome: PaymentOutcome,
  ) {
    return this.paymentRepository.processPayment(
      orderId,
      userId,
      idempotencyKey,
      outcome,
    );
  }

  async getPaymentAttempts(orderId: string, userId: string) {
    return this.paymentRepository.findPaymentAttempts(orderId, userId);
  }
}
