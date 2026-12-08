
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CartService } from "../../../src/modules/cart/cart.service.js";
import type { CartRepository } from "../../../src/modules/cart/cart.repository.js";
import { AppError } from "../../../src/common/errors/app-error.js";

describe("CartService", () => {
  const userId = "550e8400-e29b-41d4-a716-446655440000";
  const productId = "660e8400-e29b-41d4-a716-446655440000";
  const cartId = "770e8400-e29b-41d4-a716-446655440000";
  const cartItemId = "880e8400-e29b-41d4-a716-446655440000";

  const cart = {
    id: cartId,
    userId,
    items: [],
  };

  const product = {
    id: productId,
    name: "Wireless Mouse",
    slug: "wireless-mouse",
    priceInPaise: 79900,
    stockQuantity: 10,
    isActive: true,
  };

  const cartItem = {
    id: cartItemId,
    cartId,
    productId,
    quantity: 2,
  };

  const repository = {
    findOrCreateCart: vi.fn(),
    findProductById: vi.fn(),
    findCartItem: vi.fn(),
    upsertCartItem: vi.fn(),
    updateCartItem: vi.fn(),
    removeCartItem: vi.fn(),
    clearCart: vi.fn(),
  };

  let service: CartService;

  beforeEach(() => {
    vi.resetAllMocks();

    service = new CartService(
      repository as unknown as CartRepository,
    );

    repository.findOrCreateCart.mockResolvedValue(cart);
  });

  describe("getCart", () => {
    it("should retrieve or create the customer's cart", async () => {
      const result = await service.getCart(userId);

      expect(repository.findOrCreateCart).toHaveBeenCalledWith(userId);
      expect(result).toEqual(cart);
    });
  });

  describe("addItem", () => {
    it("should add an active product to the cart", async () => {
      repository.findProductById.mockResolvedValue(product);
      repository.findCartItem.mockResolvedValue(null);

      const result = await service.addItem(userId, productId, 2);

      expect(repository.findProductById).toHaveBeenCalledWith(productId);
      expect(repository.upsertCartItem).toHaveBeenCalledWith(
        cartId,
        productId,
        2,
      );
      expect(repository.findOrCreateCart).toHaveBeenCalledTimes(2);
      expect(result).toEqual(cart);
    });

    it("should reject a product that does not exist", async () => {
      repository.findProductById.mockResolvedValue(null);

      await expect(
        service.addItem(userId, productId, 1),
      ).rejects.toMatchObject({
        statusCode: 404,
        message: "Product not found",
      });

      expect(repository.upsertCartItem).not.toHaveBeenCalled();
    });

    it("should reject an inactive product", async () => {
      repository.findProductById.mockResolvedValue({
        ...product,
        isActive: false,
      });

      await expect(
        service.addItem(userId, productId, 1),
      ).rejects.toBeInstanceOf(AppError);

      expect(repository.upsertCartItem).not.toHaveBeenCalled();
    });

    it("should reject a product that is out of stock", async () => {
      repository.findProductById.mockResolvedValue({
        ...product,
        stockQuantity: 0,
      });

      await expect(
        service.addItem(userId, productId, 1),
      ).rejects.toMatchObject({
        statusCode: 409,
        message: "Product is out of stock",
      });

      expect(repository.upsertCartItem).not.toHaveBeenCalled();
    });

    it("should reject adding more than the available stock", async () => {
      repository.findProductById.mockResolvedValue(product);
      repository.findCartItem.mockResolvedValue({
        ...cartItem,
        quantity: 8,
      });

      await expect(
        service.addItem(userId, productId, 3),
      ).rejects.toMatchObject({
        statusCode: 409,
      });

      expect(repository.upsertCartItem).not.toHaveBeenCalled();
    });
  });

  describe("updateItem", () => {
    it("should update an existing cart item's quantity", async () => {
      repository.findProductById.mockResolvedValue(product);
      repository.findCartItem.mockResolvedValue(cartItem);

      const result = await service.updateItem(userId, productId, 5);

      expect(repository.updateCartItem).toHaveBeenCalledWith(
        cartItemId,
        5,
      );
      expect(repository.findOrCreateCart).toHaveBeenCalledTimes(2);
      expect(result).toEqual(cart);
    });

    it("should reject updating a product that does not exist", async () => {
      repository.findProductById.mockResolvedValue(null);

      await expect(
        service.updateItem(userId, productId, 2),
      ).rejects.toMatchObject({
        statusCode: 404,
        message: "Product not found",
      });

      expect(repository.updateCartItem).not.toHaveBeenCalled();
    });

    it("should reject a quantity greater than available stock", async () => {
      repository.findProductById.mockResolvedValue(product);

      await expect(
        service.updateItem(userId, productId, 11),
      ).rejects.toMatchObject({
        statusCode: 409,
      });

      expect(repository.findCartItem).not.toHaveBeenCalled();
      expect(repository.updateCartItem).not.toHaveBeenCalled();
    });

    it("should reject updating a product that is not in the cart", async () => {
      repository.findProductById.mockResolvedValue(product);
      repository.findCartItem.mockResolvedValue(null);

      await expect(
        service.updateItem(userId, productId, 2),
      ).rejects.toMatchObject({
        statusCode: 404,
        message: "Cart item not found",
      });

      expect(repository.updateCartItem).not.toHaveBeenCalled();
    });
  });

  describe("removeItem", () => {
    it("should remove an existing cart item", async () => {
      repository.findCartItem.mockResolvedValue(cartItem);

      const result = await service.removeItem(userId, productId);

      expect(repository.removeCartItem).toHaveBeenCalledWith(cartItemId);
      expect(repository.findOrCreateCart).toHaveBeenCalledTimes(2);
      expect(result).toEqual(cart);
    });

    it("should reject removing an item that is not in the cart", async () => {
      repository.findCartItem.mockResolvedValue(null);

      await expect(
        service.removeItem(userId, productId),
      ).rejects.toMatchObject({
        statusCode: 404,
        message: "Cart item not found",
      });

      expect(repository.removeCartItem).not.toHaveBeenCalled();
    });
  });

  describe("clearCart", () => {
    it("should remove all items from the customer's cart", async () => {
      const result = await service.clearCart(userId);

      expect(repository.clearCart).toHaveBeenCalledWith(cartId);
      expect(repository.findOrCreateCart).toHaveBeenCalledTimes(2);
      expect(result).toEqual(cart);
    });
  });
});
