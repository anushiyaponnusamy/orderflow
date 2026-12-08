import { z } from "zod";

import { OrderStatus } from "../../../generated/prisma/client.js";

export const getAdminOrdersSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(10),
    status: z.nativeEnum(OrderStatus).optional(),
  }),
});

export const getAdminOrderByIdSchema = z.object({
  params: z.object({
    id: z.string().uuid("Invalid order ID"),
  }),
});

export const updateAdminOrderStatusSchema = z.object({
  params: z.object({
    id: z.string().uuid("Invalid order ID"),
  }),
  body: z.object({
    status: z.nativeEnum(OrderStatus),
  }),
});

export type GetAdminOrdersInput = z.infer<typeof getAdminOrdersSchema>;

export type GetAdminOrderByIdInput = z.infer<typeof getAdminOrderByIdSchema>;

export type UpdateAdminOrderStatusInput = z.infer<typeof updateAdminOrderStatusSchema>;
