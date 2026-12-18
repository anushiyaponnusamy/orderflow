import { z } from "zod";

export const processPaymentSchema = z.object({
  params: z.object({
    id: z.string().uuid("Invalid order ID"),
  }),
  headers: z.object({
    "idempotency-key": z.string().uuid("A valid idempotency key is required"),
  }),
  body: z.object({
    outcome: z.enum(["SUCCESS", "FAILURE"]),
  }),
});

export type ProcessPaymentInput = z.infer<typeof processPaymentSchema>;

export const createRazorpayOrderSchema = z.object({
  params: z.object({
    id: z.string().uuid("Invalid order ID"),
  }),
  headers: z.object({
    "idempotency-key": z.string().uuid("A valid idempotency key is required"),
  }),
  body: z.object({}).optional(),
});

export type CreateRazorpayOrderInput = z.infer<typeof createRazorpayOrderSchema>;

export const verifyRazorpayPaymentSchema = z.object({
  params: z.object({
    id: z.string().uuid("Invalid order ID"),
  }),
  body: z.object({
    razorpay_order_id: z.string().min(1, "Razorpay order ID is required"),
    razorpay_payment_id: z.string().min(1, "Razorpay payment ID is required"),
    razorpay_signature: z.string().min(1, "Razorpay signature is required"),
  }),
});

export type VerifyRazorpayPaymentInput = z.infer<typeof verifyRazorpayPaymentSchema>;
