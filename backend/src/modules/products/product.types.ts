export interface CreateProductData {
  name: string;
  slug: string;
  description?: string;
  priceInPaise: number;
  stockQuantity: number;
}

export interface UpdateProductData {
  name?: string;
  slug?: string;
  description?: string;
  priceInPaise?: number;
  stockQuantity?: number;
}
