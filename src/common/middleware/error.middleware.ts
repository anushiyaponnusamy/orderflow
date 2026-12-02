import type { ErrorRequestHandler } from "express";
import { AppError } from "../errors/app-error.js";
import { logger } from "../../config/logger.js";

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  if (error instanceof AppError) {
    logger.warn(
      {
        requestId: req.requestId,
        statusCode: error.statusCode,
        message: error.message,
      },
      "Application error",
    );

    res.status(error.statusCode).json({
      success: false,
      message: error.message,
      ...(error.details !== undefined && {
        errors: error.details,
      }),
      requestId: req.requestId,
    });

    return;
  }

  logger.error(
    {
      err: error,
      requestId: req.requestId,
    },
    "Unexpected server error",
  );

  res.status(500).json({
    success: false,
    message: "Internal server error",
    requestId: req.requestId,
  });
};
