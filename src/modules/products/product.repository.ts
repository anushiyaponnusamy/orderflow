import type { PrismaClient } from "../../../generated/prisma/client.js";
import type { UpdateProductData } from "./product.types.js";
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
  async findActiveProductById(id: string) {
    return this.db.product.findFirst({
      where: {
        id,
        isActive: true,
      },
    });
  }
  async findProductBySlug(slug: string) {
    return this.db.product.findUnique({
      where: { slug },
    });
  }
  async createProduct(data: {
    name: string;
    slug: string;
    description?: string;
    priceInPaise: number;
  }) {
    return this.db.product.create({
      data,
    });
  }

  async updateProduct(id: string, data: UpdateProductData) {
    return this.db.product.update({
      where: { id },
      data,
    });
  }
  async deactivateProduct(id: string) {
    return this.db.product.update({
      where: { id },
      data: {
        isActive: false,
      },
    });
  }
}
