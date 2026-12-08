
import { describe, it, expect } from "vitest";

import {
  placeOrderSchema,
  getOrdersSchema,
  getOrderByIdSchema,
} from "../../../src/modules/orders/order.validation.js";

describe("Order Validation", () => {
  describe("placeOrderSchema", () => {
    it("should accept a valid idempotency key", () => {
      const result = placeOrderSchema.safeParse({
        headers: {
          "idempotency-key": "123e4567-e89b-42d3-a456-426614174000",
        },
      });

      expect(result.success).toBe(true);
    });

    it("should reject a missing idempotency key", () => {
      const result = placeOrderSchema.safeParse({
        headers: {},
      });

      expect(result.success).toBe(false);
    });

    it("should reject an invalid idempotency key", () => {
      const result = placeOrderSchema.safeParse({
        headers: {
          "idempotency-key": "invalid-key",
        },
      });

      expect(result.success).toBe(false);
    });
  });

  describe("getOrdersSchema", () => {
    it("should apply default pagination values", () => {
      const result = getOrdersSchema.safeParse({
        query: {},
      });

      expect(result.success).toBe(true);

      if (result.success) {
        expect(result.data.query).toEqual({
          page: 1,
          limit: 10,
        });
      }
    });

    it("should accept valid pagination values", () => {
      const result = getOrdersSchema.safeParse({
        query: {
          page: "2",
          limit: "20",
        },
      });

      expect(result.success).toBe(true);

      if (result.success) {
        expect(result.data.query.page).toBe(2);
        expect(result.data.query.limit).toBe(20);
      }
    });

    it("should reject a zero page number", () => {
      const result = getOrdersSchema.safeParse({
        query: {
          page: "0",
          limit: "10",
        },
      });

      expect(result.success).toBe(false);
    });

    it("should reject a limit greater than 100", () => {
      const result = getOrdersSchema.safeParse({
        query: {
          page: "1",
          limit: "101",
        },
      });

      expect(result.success).toBe(false);
    });

    it("should reject non-numeric pagination values", () => {
      const result = getOrdersSchema.safeParse({
        query: {
          page: "abc",
          limit: "10",
        },
      });

      expect(result.success).toBe(false);
    });
  });

  describe("getOrderByIdSchema", () => {
    it("should accept a valid UUID", () => {
      const result = getOrderByIdSchema.safeParse({
        params: {
          id: "123e4567-e89b-42d3-a456-426614174000",
        },
      });

      expect(result.success).toBe(true);
    });

    it("should reject an invalid UUID", () => {
      const result = getOrderByIdSchema.safeParse({
        params: {
          id: "invalid-id",
        },
      });

      expect(result.success).toBe(false);
    });
  });
});
