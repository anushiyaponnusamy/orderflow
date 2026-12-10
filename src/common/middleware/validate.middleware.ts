import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { AppError } from "../errors/app-error.js";

export function validate<T>(schema: ZodType<T>): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse({
      body: req.body,
      headers: req.headers,
      params: req.params,
      query: req.query,
    });

    if (!result.success) {
      next(
        new AppError(
          400,
          "Request validation failed",
          result.error.flatten().fieldErrors,
        ),
      );
      return;
    }

    res.locals.validated = result.data;
    next();
  };
}
