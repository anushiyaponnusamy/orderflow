import type { RequestHandler } from "express";

import { sendSuccess } from "../../common/utils/api-response.js";
import { asyncHandler } from "../../common/middleware/async-handler.js";

import type { ProductService } from "./product.service.js";

export class ProductController {
  constructor(private readonly productService: ProductService) {}

  getProducts: RequestHandler = asyncHandler(async (_req, res) => {
    const { page, limit } = res.locals.validated.query;

    const result = await this.productService.getProducts(page, limit);

    sendSuccess(res, {
      message: "Products fetched successfully",
      data: result,
    });
  });

  getProductById: RequestHandler = asyncHandler(async (_req, res) => {
    const { id } = res.locals.validated.params;

    const product = await this.productService.getProductById(id);

    sendSuccess(res, {
      message: "Product fetched successfully",
      data: product,
    });
  });

  createProduct: RequestHandler = asyncHandler(async (_req, res) => {
    const product = await this.productService.createProduct(res.locals.validated.body);

    sendSuccess(res, {
      statusCode: 201,
      message: "Product created successfully",
      data: product,
    });
  });
  updateProduct: RequestHandler = asyncHandler(async (_req, res) => {
    const { id } = res.locals.validated.params;
    const data = res.locals.validated.body;

    const product = await this.productService.updateProduct(id, data);

    sendSuccess(res, {
      message: "Product updated successfully",
      data: product,
    });
  });

  deactivateProduct: RequestHandler = asyncHandler(async (_req, res) => {
    const { id } = res.locals.validated.params;

    const product = await this.productService.deactivateProduct(id);

    sendSuccess(res, {
      message: "Product deactivated successfully",
      data: product,
    });
  });
}
