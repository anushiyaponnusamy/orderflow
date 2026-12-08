
import { describe, it, expect, vi, beforeEach } from "vitest";

import { ProductService } from "../../../src/modules/products/product.service.js";
import type { ProductRepository } from "../../../src/modules/products/product.repository.js";

import type {
  CreateProductData,
  UpdateProductData,
} from "../../../src/modules/products/product.types.js";

describe("ProductService", () => {
  it("should calculate pagination correctly", async () => {
    const findActiveProducts = vi
      .fn()
      .mockResolvedValue([{ id: "product-1", name: "Wireless Mouse" }]);

    const countActiveProducts = vi.fn().mockResolvedValue(21);

    const repository = {
      findActiveProducts,
      countActiveProducts,
    } as unknown as ProductRepository;

    const service = new ProductService(repository);

    const result = await service.getProducts(2, 10);

    expect(findActiveProducts).toHaveBeenCalledWith(10, 10);
    expect(countActiveProducts).toHaveBeenCalledOnce();

    expect(result.pagination).toEqual({
      page: 2,
      limit: 10,
      total: 21,
      totalPages: 3,
    });
  });

  it("should return an empty product list when no products exist", async () => {
    const repository = {
      findActiveProducts: vi.fn().mockResolvedValue([]),
      countActiveProducts: vi.fn().mockResolvedValue(0),
    } as unknown as ProductRepository;

    const service = new ProductService(repository);

    const result = await service.getProducts(1, 10);

    expect(result.products).toEqual([]);
    expect(result.pagination.totalPages).toBe(0);
  });
});

describe("ProductService - Product Management", () => {
  const existingProduct = {
    id: "550e8400-e29b-41d4-a716-446655440000",
    name: "Gaming Mouse",
    slug: "gaming-mouse",
    description: "Gaming mouse",
    priceInPaise: 199900,
    isActive: true,
  };

  const repository = {
    findActiveProductById: vi.fn(),
    findProductBySlug: vi.fn(),
    createProduct: vi.fn(),
    updateProduct: vi.fn(),
    deactivateProduct: vi.fn(),
  };

  let service: ProductService;

  beforeEach(() => {
    vi.resetAllMocks();
    service = new ProductService(repository as unknown as ProductRepository);
  });

  it("should return an existing active product by ID", async () => {
    repository.findActiveProductById.mockResolvedValue(existingProduct);

    const result = await service.getProductById(existingProduct.id);

    expect(repository.findActiveProductById).toHaveBeenCalledWith(
      existingProduct.id,
    );
    expect(result).toEqual(existingProduct);
  });

  it("should reject when the requested product does not exist", async () => {
    repository.findActiveProductById.mockResolvedValue(null);

    await expect(
      service.getProductById(existingProduct.id),
    ).rejects.toMatchObject({
      statusCode: 404,
      message: "Product not found",
    });
  });

  it("should create a product when the slug is available", async () => {
    const data: CreateProductData = {
      name: "Gaming Mouse",
      slug: "gaming-mouse",
      priceInPaise: 199900,
    };

    repository.findProductBySlug.mockResolvedValue(null);
    repository.createProduct.mockResolvedValue(existingProduct);

    const result = await service.createProduct(data);

    expect(repository.createProduct).toHaveBeenCalledWith(data);
    expect(result).toEqual(existingProduct);
  });

  it("should reject product creation when slug already exists", async () => {
    repository.findProductBySlug.mockResolvedValue(existingProduct);

    const data: CreateProductData = {
      name: "Another Mouse",
      slug: "gaming-mouse",
      priceInPaise: 99900,
    };

    await expect(service.createProduct(data)).rejects.toMatchObject({
      statusCode: 409,
      message: "Product slug already exists",
    });

    expect(repository.createProduct).not.toHaveBeenCalled();
  });

  it("should update an existing product without changing its slug", async () => {
    const data: UpdateProductData = {
      priceInPaise: 179900,
    };

    repository.findActiveProductById.mockResolvedValue(existingProduct);
    repository.updateProduct.mockResolvedValue({
      ...existingProduct,
      ...data,
    });

    const result = await service.updateProduct(existingProduct.id, data);

    expect(repository.findProductBySlug).not.toHaveBeenCalled();
    expect(repository.updateProduct).toHaveBeenCalledWith(
      existingProduct.id,
      data,
    );
    expect(result.priceInPaise).toBe(179900);
  });

  it("should update a product when the new slug is available", async () => {
    const data: UpdateProductData = {
      slug: "updated-gaming-mouse",
    };

    repository.findActiveProductById.mockResolvedValue(existingProduct);
    repository.findProductBySlug.mockResolvedValue(null);
    repository.updateProduct.mockResolvedValue({
      ...existingProduct,
      ...data,
    });

    const result = await service.updateProduct(existingProduct.id, data);

    expect(repository.findProductBySlug).toHaveBeenCalledWith(data.slug);
    expect(repository.updateProduct).toHaveBeenCalledWith(
      existingProduct.id,
      data,
    );
    expect(result.slug).toBe(data.slug);
  });

  it("should reject updating a product with an already existing slug", async () => {
    const data: UpdateProductData = {
      slug: "another-product",
    };

    repository.findActiveProductById.mockResolvedValue(existingProduct);
    repository.findProductBySlug.mockResolvedValue({
      ...existingProduct,
      id: "another-product-id",
      slug: "another-product",
    });

    await expect(
      service.updateProduct(existingProduct.id, data),
    ).rejects.toMatchObject({
      statusCode: 409,
      message: "Product slug already exists",
    });

    expect(repository.updateProduct).not.toHaveBeenCalled();
  });

  it("should reject updating a product that does not exist", async () => {
    repository.findActiveProductById.mockResolvedValue(null);

    await expect(
      service.updateProduct(existingProduct.id, {
        name: "Updated Mouse",
      }),
    ).rejects.toMatchObject({
      statusCode: 404,
    });

    expect(repository.updateProduct).not.toHaveBeenCalled();
  });

  it("should deactivate an active product", async () => {
    repository.findActiveProductById.mockResolvedValue(existingProduct);
    repository.deactivateProduct.mockResolvedValue({
      ...existingProduct,
      isActive: false,
    });

    const result = await service.deactivateProduct(existingProduct.id);

    expect(repository.deactivateProduct).toHaveBeenCalledWith(
      existingProduct.id,
    );
    expect(result.isActive).toBe(false);
  });

  it("should reject deactivating a product that does not exist", async () => {
    repository.findActiveProductById.mockResolvedValue(null);

    await expect(
      service.deactivateProduct(existingProduct.id),
    ).rejects.toMatchObject({
      statusCode: 404,
    });

    expect(repository.deactivateProduct).not.toHaveBeenCalled();
  });
});
