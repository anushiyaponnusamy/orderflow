import type { PrismaClient } from "../../../generated/prisma/client.js";

export class CartRepository {
  constructor(private readonly db: PrismaClient) {}

  async findOrCreateCart(userId: string) {
    return this.db.cart.upsert({
      where: { userId },
      update: {},
      create: { userId },
      include: {
        items: {
          include: {
            product: true,
          },
          orderBy: {
            createdAt: "asc",
          },
        },
      },
    });
  }

  async findProductById(productId: string) {
    return this.db.product.findUnique({
      where: { id: productId },
    });
  }

  async findCartItem(cartId: string, productId: string) {
    return this.db.cartItem.findUnique({
      where: {
        cartId_productId: {
          cartId,
          productId,
        },
      },
    });
  }

  async upsertCartItem(cartId: string, productId: string, quantity: number) {
    return this.db.cartItem.upsert({
      where: {
        cartId_productId: {
          cartId,
          productId,
        },
      },
      update: {
        quantity: {
          increment: quantity,
        },
      },
      create: {
        cartId,
        productId,
        quantity,
      },
    });
  }

  async updateCartItem(itemId: string, quantity: number) {
    return this.db.cartItem.update({
      where: { id: itemId },
      data: { quantity },
    });
  }

  async removeCartItem(itemId: string) {
    return this.db.cartItem.delete({
      where: { id: itemId },
    });
  }

  async clearCart(cartId: string) {
    return this.db.cartItem.deleteMany({
      where: { cartId },
    });
  }
}
