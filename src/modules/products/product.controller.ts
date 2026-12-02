import type { RequestHandler } from "express";
import { z } from "zod";

import { AppError } from "../../common/errors/app-error.js";
import { sendSuccess } from "../../common/utils/api-response.js";
import { asyncHandler } from "../../common/middleware/async-handler.js";

import type { ProductService } from "./product.service.js";

const productQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(50).default(10),
});

export class ProductController {
  constructor(private readonly productService: ProductService) {}

  getProducts: RequestHandler = asyncHandler(async (req, res) => {
    const validation = productQuerySchema.safeParse(req.query);

    if (!validation.success) {
      throw new AppError(
        400,
        "Invalid pagination parameters",
        validation.error.flatten().fieldErrors,
      );
    }

    const { page, limit } = validation.data;

    const result = await this.productService.getProducts(page, limit);

    sendSuccess(res, {
      message: "Products fetched successfully",
      data: result,
    });
  });
}
