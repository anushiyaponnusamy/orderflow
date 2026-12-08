import { AppError } from "../../common/errors/app-error.js";
import type { CartRepository } from "./cart.repository.js";

export class CartService {
  constructor(private readonly cartRepository: CartRepository) {}

  async getCart(userId: string) {
    return this.cartRepository.findOrCreateCart(userId);
  }

  async addItem(userId: string, productId: string, quantity: number) {
    const cart = await this.cartRepository.findOrCreateCart(userId);

    const product = await this.cartRepository.findProductById(productId);

    if (!product || !product.isActive) {
      throw new AppError(404, "Product not found");
    }

    if (product.stockQuantity < 1) {
      throw new AppError(409, "Product is out of stock");
    }

    const existingItem = await this.cartRepository.findCartItem(cart.id, productId);

    const requestedQuantity = (existingItem?.quantity ?? 0) + quantity;

    if (requestedQuantity > product.stockQuantity) {
      throw new AppError(
        409,
        `Only ${product.stockQuantity} units are currently available`,
      );
    }

    await this.cartRepository.upsertCartItem(cart.id, productId, quantity);

    return this.cartRepository.findOrCreateCart(userId);
  }

  async updateItem(userId: string, productId: string, quantity: number) {
    const cart = await this.cartRepository.findOrCreateCart(userId);

    const product = await this.cartRepository.findProductById(productId);

    if (!product || !product.isActive) {
      throw new AppError(404, "Product not found");
    }

    if (quantity > product.stockQuantity) {
      throw new AppError(
        409,
        `Only ${product.stockQuantity} units are currently available`,
      );
    }

    const existingItem = await this.cartRepository.findCartItem(cart.id, productId);

    if (!existingItem) {
      throw new AppError(404, "Cart item not found");
    }

    await this.cartRepository.updateCartItem(existingItem.id, quantity);

    return this.cartRepository.findOrCreateCart(userId);
  }

  async removeItem(userId: string, productId: string) {
    const cart = await this.cartRepository.findOrCreateCart(userId);

    const existingItem = await this.cartRepository.findCartItem(cart.id, productId);

    if (!existingItem) {
      throw new AppError(404, "Cart item not found");
    }

    await this.cartRepository.removeCartItem(existingItem.id);

    return this.cartRepository.findOrCreateCart(userId);
  }

  async clearCart(userId: string) {
    const cart = await this.cartRepository.findOrCreateCart(userId);

    await this.cartRepository.clearCart(cart.id);

    return this.cartRepository.findOrCreateCart(userId);
  }
}
