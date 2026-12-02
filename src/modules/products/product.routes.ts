import { Router } from "express";
import type { ProductController } from "./product.controller.js";

export function createProductRoutes(productController: ProductController) {
  const router = Router();

  router.get("/", productController.getProducts);

  return router;
}
