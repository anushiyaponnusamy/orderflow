
import { describe, it, expect, vi } from "vitest";

import { ProductService } from "../../../src/modules/products/product.service.js";
import type { ProductRepository } from "../../../src/modules/products/product.repository.js";

describe("ProductService", () => {
  it("should calculate pagination correctly", async () => {
    const findActiveProducts = vi.fn().mockResolvedValue([
      { id: "product-1", name: "Wireless Mouse" },
    ]);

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
