import type { Request, Response, NextFunction } from "express";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { validate } from "../../src/common/middleware/validate.middleware.js";

describe("validate middleware", () => {
  it("passes request headers to schemas", () => {
    const req = {
      body: {},
      headers: {
        "idempotency-key": "123e4567-e89b-42d3-a456-426614174000",
      },
      params: {},
      query: {},
    } as unknown as Request;
    const res = { locals: {} } as Response;
    const next = vi.fn() as NextFunction;
    const middleware = validate(
      z.object({
        headers: z.object({
          "idempotency-key": z.string().uuid(),
        }),
      }),
    );

    middleware(req, res, next);

    expect(next).toHaveBeenCalledWith();
    expect(res.locals.validated).toEqual({
      headers: {
        "idempotency-key": "123e4567-e89b-42d3-a456-426614174000",
      },
    });
  });
});
