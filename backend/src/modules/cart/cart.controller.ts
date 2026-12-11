import type { RequestHandler } from "express";

import { asyncHandler } from "../../common/middleware/async-handler.js";
import type { CartService } from "./cart.service.js";

import type {
  AddCartItemInput,
  UpdateCartItemInput,
  RemoveCartItemInput,
} from "./cart.validation.js";

export class CartController {
  constructor(private readonly cartService: CartService) {}

  getCart: RequestHandler = asyncHandler(async (req, res) => {
    const result = await this.cartService.getCart(req.user!.userId);

    res.status(200).json({
      success: true,
      message: "Cart retrieved successfully",
      data: result,
    });
  });

  addItem: RequestHandler = asyncHandler(async (_req, res) => {
    const { body } = res.locals.validated as AddCartItemInput;

    const result = await this.cartService.addItem(
      _req.user!.userId,
      body.productId,
      body.quantity,
    );

    res.status(200).json({
      success: true,
      message: "Product added to cart successfully",
      data: result,
    });
  });

  updateItem: RequestHandler = asyncHandler(async (req, res) => {
    const { params, body } = res.locals.validated as UpdateCartItemInput;

    const result = await this.cartService.updateItem(
      req.user!.userId,
      params.productId,
      body.quantity,
    );

    res.status(200).json({
      success: true,
      message: "Cart item updated successfully",
      data: result,
    });
  });

  removeItem: RequestHandler = asyncHandler(async (req, res) => {
    const { params } = res.locals.validated as RemoveCartItemInput;

    const result = await this.cartService.removeItem(req.user!.userId, params.productId);

    res.status(200).json({
      success: true,
      message: "Product removed from cart successfully",
      data: result,
    });
  });

  clearCart: RequestHandler = asyncHandler(async (req, res) => {
    const result = await this.cartService.clearCart(req.user!.userId);

    res.status(200).json({
      success: true,
      message: "Cart cleared successfully",
      data: result,
    });
  });
}
