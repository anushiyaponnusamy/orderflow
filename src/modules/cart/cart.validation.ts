import { z } from "zod";

export const addCartItemSchema = z.object({
  body: z.object({
    productId: z.string().uuid(),
    quantity: z.number().int().positive().max(100),
  }),
});

export const updateCartItemSchema = z.object({
  params: z.object({
    productId: z.string().uuid(),
  }),
  body: z.object({
    quantity: z.number().int().positive().max(100),
  }),
});

export const removeCartItemSchema = z.object({
  params: z.object({
    productId: z.string().uuid(),
  }),
});

export type AddCartItemInput = z.infer<typeof addCartItemSchema>;
export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>;
export type RemoveCartItemInput = z.infer<typeof removeCartItemSchema>;
