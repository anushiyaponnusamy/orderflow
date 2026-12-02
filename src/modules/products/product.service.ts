import type { ProductRepository } from "./product.repository.js";

export class ProductService {
  constructor(private readonly productRepository: ProductRepository) {}

  async getProducts(page: number, limit: number) {
    const skip = (page - 1) * limit;

    const [products, total] = await Promise.all([
      this.productRepository.findActiveProducts(skip, limit),
      this.productRepository.countActiveProducts(),
    ]);

    return {
      products,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}
