
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";

import { CartController } from "../../../src/modules/cart/cart.controller.js";
import type { CartService } from "../../../src/modules/cart/cart.service.js";

describe("CartController", () => {
  const userId = "550e8400-e29b-41d4-a716-446655440000";
  const productId = "660e8400-e29b-41d4-a716-446655440000";

  const cart = {
    id: "770e8400-e29b-41d4-a716-446655440000",
    userId,
    items: [],
  };

  const service = {
    getCart: vi.fn(),
    addItem: vi.fn(),
    updateItem: vi.fn(),
    removeItem: vi.fn(),
    clearCart: vi.fn(),
  };

  let controller: CartController;

  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: NextFunction;

  beforeEach(() => {
    vi.resetAllMocks();

    controller = new CartController(service as unknown as CartService);

    req = {
      user: {
        userId,
        role: "CUSTOMER" as never,
      },
    };

    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
      locals: {
        validated: {
          body: {
            productId,
            quantity: 2,
          },
          params: {
            productId,
          },
        },
      },
    };

    next = vi.fn();
  });

  async function execute(handler: unknown) {
    const requestHandler = handler as (
      req: Request,
      res: Response,
      next: NextFunction,
    ) => void;

    requestHandler(req as Request, res as Response, next);

    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  it("should return the customer's cart", async () => {
    service.getCart.mockResolvedValue(cart);

    await execute(controller.getCart);

    expect(service.getCart).toHaveBeenCalledWith(userId);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      message: "Cart retrieved successfully",
      data: cart,
    });
  });

  it("should add an item to the cart", async () => {
    service.addItem.mockResolvedValue(cart);

    await execute(controller.addItem);

    expect(service.addItem).toHaveBeenCalledWith(userId, productId, 2);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("should update a cart item", async () => {
    service.updateItem.mockResolvedValue(cart);

    await execute(controller.updateItem);

    expect(service.updateItem).toHaveBeenCalledWith(userId, productId, 2);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("should remove a cart item", async () => {
    service.removeItem.mockResolvedValue(cart);

    await execute(controller.removeItem);

    expect(service.removeItem).toHaveBeenCalledWith(userId, productId);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("should clear the cart", async () => {
    service.clearCart.mockResolvedValue(cart);

    await execute(controller.clearCart);

    expect(service.clearCart).toHaveBeenCalledWith(userId);
    expect(res.status).toHaveBeenCalledWith(200);
  });
});
