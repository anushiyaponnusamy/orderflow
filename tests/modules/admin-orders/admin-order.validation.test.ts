import { describe, expect, it } from "vitest";

import {
  getAdminOrdersSchema,
  getAdminOrderByIdSchema,
  updateAdminOrderStatusSchema,
} from "../../../src/modules/admin-orders/admin-order.validation.js";

import { OrderStatus } from "../../../generated/prisma/client.js";

describe("admin order validation", () => {
  it("accepts valid order list query", () => {
    const result = getAdminOrdersSchema.safeParse({
      query: {
        page: "1",
        limit: "10",
        status: "CONFIRMED",
      },
    });

    expect(result.success).toBe(true);
  });

  it("rejects invalid order status filter", () => {
    const result = getAdminOrdersSchema.safeParse({
      query: {
        status: "INVALID",
      },
    });

    expect(result.success).toBe(false);
  });

  it("accepts valid order UUID", () => {
    const result = getAdminOrderByIdSchema.safeParse({
      params: {
        id: "550e8400-e29b-41d4-a716-446655440000",
      },
    });

    expect(result.success).toBe(true);
  });

  it("rejects invalid order UUID", () => {
    const result = getAdminOrderByIdSchema.safeParse({
      params: {
        id: "not-a-uuid",
      },
    });

    expect(result.success).toBe(false);
  });

  it("accepts a valid status update", () => {
    const result = updateAdminOrderStatusSchema.safeParse({
      params: {
        id: "550e8400-e29b-41d4-a716-446655440000",
      },
      body: {
        status: OrderStatus.PROCESSING,
      },
    });

    expect(result.success).toBe(true);
  });

  it("rejects an invalid status update", () => {
    const result = updateAdminOrderStatusSchema.safeParse({
      params: {
        id: "550e8400-e29b-41d4-a716-446655440000",
      },
      body: {
        status: "INVALID",
      },
    });

    expect(result.success).toBe(false);
  });
});
