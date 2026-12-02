import type { PrismaClient } from "../../../generated/prisma/client.js";

export class ProductRepository {
  constructor(private readonly db: PrismaClient) {}

  async findActiveProducts(skip: number, take: number) {
    return this.db.product.findMany({
      where: {
        isActive: true,
      },
      orderBy: {
        createdAt: "desc",
      },
      skip,
      take,
    });
  }

  async countActiveProducts() {
    return this.db.product.count({
      where: {
        isActive: true,
      },
    });
  }
}
