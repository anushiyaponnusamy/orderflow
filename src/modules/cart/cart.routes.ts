import { Router } from "express";

import { prisma } from "../../config/database.js";
import { validate } from "../../common/middleware/validate.middleware.js";
import { authenticate } from "../../middleware/auth.middleware.js";

import { CartRepository } from "./cart.repository.js";
import { CartService } from "./cart.service.js";
import { CartController } from "./cart.controller.js";

import {
  addCartItemSchema,
  updateCartItemSchema,
  removeCartItemSchema,
} from "./cart.validation.js";

const router = Router();

const cartRepository = new CartRepository(prisma);
const cartService = new CartService(cartRepository);
const cartController = new CartController(cartService);

// All cart routes require authentication.
router.use(authenticate);

router.get("/", cartController.getCart);

router.post("/items", validate(addCartItemSchema), cartController.addItem);

router.patch(
  "/items/:productId",
  validate(updateCartItemSchema),
  cartController.updateItem,
);

router.delete(
  "/items/:productId",
  validate(removeCartItemSchema),
  cartController.removeItem,
);

router.delete("/", cartController.clearCart);

export default router;
