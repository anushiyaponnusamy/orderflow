import { prisma } from "../../config/database.js";

import { ProductRepository } from "./product.repository.js";
import { ProductService } from "./product.service.js";
import { ProductController } from "./product.controller.js";
import { createProductRoutes } from "./product.routes.js";

const productRepository = new ProductRepository(prisma);

const productService = new ProductService(productRepository);

const productController = new ProductController(productService);

export const productRouter = createProductRoutes(productController);
