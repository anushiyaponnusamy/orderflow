export interface CreateProductData {
  name: string;
  slug: string;
  description?: string;
  priceInPaise: number;
}

export interface UpdateProductData {
  name?: string;
  slug?: string;
  description?: string;
  priceInPaise?: number;
}
