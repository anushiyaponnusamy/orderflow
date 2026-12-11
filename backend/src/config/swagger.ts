import swaggerJsdoc from "swagger-jsdoc";

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: "3.0.3",

    info: {
      title: "OrderFlow API",
      version: "1.0.0",
      description:
        "REST API documentation for OrderFlow, an e-commerce order and inventory management system.",
    },

    servers: [
      {
        url: "http://localhost:5000",
        description: "Local development server",
      },
    ],

    tags: [
      { name: "Health", description: "Application health and readiness" },
      { name: "Products", description: "Product browsing and management" },
      { name: "Authentication", description: "Customer registration and login" },
      { name: "Cart", description: "Shopping cart operations" },
      { name: "Orders", description: "Customer order management and tracking" },
      { name: "Payments", description: "Payment processing and history" },
      { name: "Admin Orders", description: "Administrative order management" },
      { name: "Admin Dashboard", description: "Administrative dashboard statistics" },
    ],

    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "Enter your JWT access token.",
        },
      },

      parameters: {
        IdempotencyKey: {
          name: "idempotency-key",
          in: "header",
          required: true,
          description: "UUID used to prevent duplicate operations.",
          schema: {
            type: "string",
            format: "uuid",
          },
        },

        Uuid: {
          name: "id",
          in: "path",
          required: true,
          schema: {
            type: "string",
            format: "uuid",
          },
        },

        Page: {
          name: "page",
          in: "query",
          schema: {
            type: "integer",
            minimum: 1,
            default: 1,
          },
        },

        Limit: {
          name: "limit",
          in: "query",
          schema: {
            type: "integer",
            minimum: 1,
            default: 10,
          },
        },
      },

      schemas: {
        ErrorResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: false },
            message: { type: "string", example: "Request failed" },
          },
        },

        ProductInput: {
          type: "object",
          required: ["name", "slug", "priceInPaise"],
          properties: {
            name: { type: "string", minLength: 2, maxLength: 100 },
            slug: {
              type: "string",
              minLength: 2,
              maxLength: 120,
              pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$",
            },
            description: { type: "string", maxLength: 500 },
            priceInPaise: { type: "integer", minimum: 1, example: 49900 },
          },
        },

        RegisterInput: {
          type: "object",
          required: ["email", "password"],
          properties: {
            email: { type: "string", format: "email" },
            password: { type: "string", minLength: 8, maxLength: 72 },
          },
        },

        LoginInput: {
          type: "object",
          required: ["email", "password"],
          properties: {
            email: { type: "string", format: "email" },
            password: { type: "string", minLength: 1, maxLength: 72 },
          },
        },

        CartItemInput: {
          type: "object",
          required: ["productId", "quantity"],
          properties: {
            productId: { type: "string", format: "uuid" },
            quantity: { type: "integer", minimum: 1, maximum: 100 },
          },
        },

        QuantityInput: {
          type: "object",
          required: ["quantity"],
          properties: {
            quantity: { type: "integer", minimum: 1, maximum: 100 },
          },
        },

        PaymentInput: {
          type: "object",
          required: ["outcome"],
          properties: {
            outcome: {
              type: "string",
              enum: ["SUCCESS", "FAILURE"],
            },
          },
        },

        UpdateOrderStatusInput: {
          type: "object",
          required: ["status"],
          properties: {
            status: {
              type: "string",
              description: "Order status defined by the application.",
              example: "PROCESSING",
            },
          },
        },

        SuccessResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: true },
            message: { type: "string" },
            data: {},
          },
        },

        PaginatedResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: true },
            message: { type: "string" },
            data: {
              type: "array",
              items: { type: "object", additionalProperties: true },
            },
            pagination: {
              type: "object",
              additionalProperties: true,
            },
          },
        },
      },
    },

    paths: {
      "/health": {
        get: {
          tags: ["Health"],
          summary: "Check application health",
          responses: {
            "200": {
              description: "Application is running",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/SuccessResponse" },
                },
              },
            },
          },
        },
      },

      "/health/db": {
        get: {
          tags: ["Health"],
          summary: "Check database connection",
          responses: {
            "200": { description: "Database connected" },
            "500": { description: "Database unavailable" },
          },
        },
      },

      "/health/ready": {
        get: {
          tags: ["Health"],
          summary: "Check database and Redis readiness",
          responses: {
            "200": { description: "All dependencies are available" },
            "503": { description: "One or more dependencies are unavailable" },
          },
        },
      },

      "/api/products": {
        get: {
          tags: ["Products"],
          summary: "Get active products",
          parameters: [
            { $ref: "#/components/parameters/Page" },
            {
              ...{
                name: "limit",
                in: "query",
                schema: { type: "integer", minimum: 1, maximum: 50, default: 10 },
              },
            },
          ],
          responses: {
            "200": { description: "Products retrieved successfully" },
          },
        },

        post: {
          tags: ["Products"],
          summary: "Create a product",
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ProductInput" },
              },
            },
          },
          responses: {
            "201": { description: "Product created successfully" },
            "401": { description: "Authentication required" },
            "403": { description: "Administrator access required" },
          },
        },
      },

      "/api/products/{id}": {
        get: {
          tags: ["Products"],
          summary: "Get a product by ID",
          parameters: [{ $ref: "#/components/parameters/Uuid" }],
          responses: {
            "200": { description: "Product retrieved successfully" },
            "404": { description: "Product not found" },
          },
        },

        patch: {
          tags: ["Products"],
          summary: "Update a product",
          security: [{ bearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/Uuid" }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  allOf: [{ $ref: "#/components/schemas/ProductInput" }],
                  description: "Provide at least one product field to update.",
                },
              },
            },
          },
          responses: {
            "200": { description: "Product updated successfully" },
            "401": { description: "Authentication required" },
            "403": { description: "Administrator access required" },
          },
        },

        delete: {
          tags: ["Products"],
          summary: "Deactivate a product",
          security: [{ bearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/Uuid" }],
          responses: {
            "200": { description: "Product deactivated successfully" },
            "401": { description: "Authentication required" },
            "403": { description: "Administrator access required" },
          },
        },
      },

      "/api/auth/register": {
        post: {
          tags: ["Authentication"],
          summary: "Register a customer",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/RegisterInput" },
              },
            },
          },
          responses: {
            "201": { description: "Registration successful" },
            "400": { description: "Validation error" },
          },
        },
      },

      "/api/auth/login": {
        post: {
          tags: ["Authentication"],
          summary: "Login",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/LoginInput" },
              },
            },
          },
          responses: {
            "200": { description: "Login successful; returns authentication data" },
            "401": { description: "Invalid credentials" },
            "429": { description: "Too many authentication requests" },
          },
        },
      },

      "/api/cart": {
        get: {
          tags: ["Cart"],
          summary: "Get the authenticated customer's cart",
          security: [{ bearerAuth: [] }],
          responses: {
            "200": { description: "Cart retrieved successfully" },
            "401": { description: "Authentication required" },
          },
        },

        delete: {
          tags: ["Cart"],
          summary: "Clear the cart",
          security: [{ bearerAuth: [] }],
          responses: {
            "200": { description: "Cart cleared successfully" },
            "401": { description: "Authentication required" },
          },
        },
      },

      "/api/cart/items": {
        post: {
          tags: ["Cart"],
          summary: "Add an item to the cart",
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CartItemInput" },
              },
            },
          },
          responses: {
            "200": { description: "Product added to cart" },
            "401": { description: "Authentication required" },
          },
        },
      },

      "/api/cart/items/{productId}": {
        patch: {
          tags: ["Cart"],
          summary: "Update cart item quantity",
          security: [{ bearerAuth: [] }],
          parameters: [
            {
              name: "productId",
              in: "path",
              required: true,
              schema: { type: "string", format: "uuid" },
            },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/QuantityInput" },
              },
            },
          },
          responses: {
            "200": { description: "Cart item updated" },
            "401": { description: "Authentication required" },
          },
        },

        delete: {
          tags: ["Cart"],
          summary: "Remove an item from the cart",
          security: [{ bearerAuth: [] }],
          parameters: [
            {
              name: "productId",
              in: "path",
              required: true,
              schema: { type: "string", format: "uuid" },
            },
          ],
          responses: {
            "200": { description: "Product removed from cart" },
            "401": { description: "Authentication required" },
          },
        },
      },

      "/api/orders": {
        get: {
          tags: ["Orders"],
          summary: "Get the authenticated customer's orders",
          security: [{ bearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/Page" },
            { $ref: "#/components/parameters/Limit" },
          ],
          responses: {
            "200": {
              description: "Orders retrieved with pagination",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/PaginatedResponse" },
                },
              },
            },
            "401": { description: "Authentication required" },
          },
        },

        post: {
          tags: ["Orders"],
          summary: "Place an order from the cart",
          security: [{ bearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/IdempotencyKey" }],
          responses: {
            "201": { description: "Order placed successfully" },
            "401": { description: "Authentication required" },
          },
        },
      },

      "/api/orders/{id}": {
        get: {
          tags: ["Orders"],
          summary: "Get order details",
          security: [{ bearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/Uuid" }],
          responses: {
            "200": { description: "Order retrieved successfully" },
            "404": { description: "Order not found" },
          },
        },
      },

      "/api/orders/{id}/tracking": {
        get: {
          tags: ["Orders"],
          summary: "Get order tracking timeline",
          security: [{ bearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/Uuid" }],
          responses: {
            "200": { description: "Order tracking retrieved successfully" },
            "404": { description: "Order not found" },
          },
        },
      },

      "/api/orders/{id}/cancel": {
        patch: {
          tags: ["Orders"],
          summary: "Cancel an order",
          security: [{ bearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/Uuid" }],
          responses: {
            "200": { description: "Order cancelled successfully" },
            "401": { description: "Authentication required" },
          },
        },
      },

      "/api/payments/{id}/pay": {
        post: {
          tags: ["Payments"],
          summary: "Process a payment for an order",
          security: [{ bearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/Uuid" },
            { $ref: "#/components/parameters/IdempotencyKey" },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/PaymentInput" },
              },
            },
          },
          responses: {
            "201": { description: "Payment attempt processed" },
            "401": { description: "Authentication required" },
          },
        },
      },

      "/api/payments/{id}/payments": {
        get: {
          tags: ["Payments"],
          summary: "Get payment attempts for an order",
          security: [{ bearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/Uuid" }],
          responses: {
            "200": { description: "Payment attempts retrieved successfully" },
            "401": { description: "Authentication required" },
          },
        },
      },

      "/api/admin/orders": {
        get: {
          tags: ["Admin Orders"],
          summary: "Get all orders",
          security: [{ bearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/Page" },
            {
              name: "limit",
              in: "query",
              schema: { type: "integer", minimum: 1, maximum: 100, default: 10 },
            },
            {
              name: "status",
              in: "query",
              schema: { type: "string" },
              description: "Filter orders by order status.",
            },
          ],
          responses: {
            "200": { description: "Orders retrieved successfully" },
            "403": { description: "Administrator access required" },
          },
        },
      },

      "/api/admin/orders/{id}": {
        get: {
          tags: ["Admin Orders"],
          summary: "Get an order by ID",
          security: [{ bearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/Uuid" }],
          responses: {
            "200": { description: "Order retrieved successfully" },
            "403": { description: "Administrator access required" },
          },
        },
      },

      "/api/admin/orders/{id}/status": {
        patch: {
          tags: ["Admin Orders"],
          summary: "Update order status",
          security: [{ bearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/Uuid" }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/UpdateOrderStatusInput" },
              },
            },
          },
          responses: {
            "200": { description: "Order status updated successfully" },
            "403": { description: "Administrator access required" },
          },
        },
      },

      "/api/admin/dashboard/stats": {
        get: {
          tags: ["Admin Dashboard"],
          summary: "Get dashboard statistics",
          security: [{ bearerAuth: [] }],
          responses: {
            "200": { description: "Dashboard statistics retrieved successfully" },
            "403": { description: "Administrator access required" },
          },
        },
      },
    },
  },

  apis: [],
};

export const swaggerSpec = swaggerJsdoc(options);
