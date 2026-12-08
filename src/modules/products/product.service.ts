import type { ProductRepository } from "./product.repository.js";
import { AppError } from "../../common/errors/app-error.js";
import type { UpdateProductData } from "./product.types.js";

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
  async getProductById(id: string) {
    const product = await this.productRepository.findActiveProductById(id);

    if (!product) {
      throw new AppError(404, "Product not found");
    }

    return product;
  }
  async createProduct(data: {
    name: string;
    slug: string;
    description?: string;
    priceInPaise: number;
  }) {
    const existingProduct = await this.productRepository.findProductBySlug(data.slug);

    if (existingProduct) {
      throw new AppError(409, "Product slug already exists");
    }

    return this.productRepository.createProduct(data);
  }
  async updateProduct(id: string, data: UpdateProductData) {
    const product = await this.productRepository.findActiveProductById(id);

    if (!product) {
      throw new AppError(404, "Product not found");
    }

    if (data.slug && data.slug !== product.slug) {
      const existingProduct = await this.productRepository.findProductBySlug(data.slug);

      if (existingProduct) {
        throw new AppError(409, "Product slug already exists");
      }
    }

    return this.productRepository.updateProduct(id, data);
  }
  async deactivateProduct(id: string) {
    const product = await this.productRepository.findActiveProductById(id);

    if (!product) {
      throw new AppError(404, "Product not found");
    }

    return this.productRepository.deactivateProduct(id);
  }
}
