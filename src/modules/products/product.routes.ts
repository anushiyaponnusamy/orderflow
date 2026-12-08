import { Router } from "express";
import { prisma } from "../../config/database.js";
import { validate } from "../../common/middleware/validate.middleware.js";
import { authenticate } from "../../middleware/auth.middleware.js";
import { authorize } from "../../middleware/authorize.middleware.js";
import { ProductRepository } from "./product.repository.js";
import { ProductService } from "./product.service.js";
import { ProductController } from "./product.controller.js";
import {
  createProductSchema,
  productQuerySchema,
  productIdSchema,
  updateProductSchema,
} from "./product.validation.js";
import { UserRole } from "../../../generated/prisma/client.js";

const router = Router();

const productRepository = new ProductRepository(prisma);
const productService = new ProductService(productRepository);
const productController = new ProductController(productService);

// Public routes
router.get("/", validate(productQuerySchema), productController.getProducts);

router.get("/:id", validate(productIdSchema), productController.getProductById);

// Admin-only routes
router.post(
  "/",
  authenticate,
  authorize(UserRole.ADMIN),
  validate(createProductSchema),
  productController.createProduct,
);

router.patch(
  "/:id",
  authenticate,
  authorize(UserRole.ADMIN),
  validate(updateProductSchema),
  productController.updateProduct,
);

router.delete(
  "/:id",
  authenticate,
  authorize(UserRole.ADMIN),
  validate(productIdSchema),
  productController.deactivateProduct,
);

export default router;
