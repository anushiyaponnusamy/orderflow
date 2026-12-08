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
