import { z } from "zod";

export const placeOrderSchema = z.object({
  headers: z.object({
    "idempotency-key": z.string().uuid("A valid idempotency key is required"),
  }),
});

export const getOrdersSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(10),
  }),
});

export const getOrderByIdSchema = z.object({
  params: z.object({
    id: z.string().uuid("Invalid order ID"),
  }),
});

export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;
export type GetOrdersInput = z.infer<typeof getOrdersSchema>;
export type GetOrderByIdInput = z.infer<typeof getOrderByIdSchema>;
