import "dotenv/config";

import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

import axios from "axios";
import { z } from "zod";

const scriptEnvSchema = z.object({
  API_BASE_URL: z.string().url().default("http://localhost:5000/api"),
  TEST_ADMIN_EMAIL: z.string().email().optional(),
  TEST_ADMIN_PASSWORD: z.string().min(1).optional(),
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().min(1).optional(),
  TEST_CUSTOMER_EMAIL: z.string().email(),
  TEST_CUSTOMER_PASSWORD: z.string().min(1),
});

const adminLoginResponseSchema = z.object({
  success: z.literal(true),
  message: z.string(),
  data: z.object({
    accessToken: z.string().min(1),
    user: z.object({
      role: z.literal("ADMIN"),
    }),
  }),
});

const customerLoginResponseSchema = z.object({
  success: z.literal(true),
  message: z.string(),
  data: z.object({
    accessToken: z.string().min(1),
    user: z.object({
      email: z.string().email(),
      role: z.literal("CUSTOMER"),
    }),
  }),
});

const productSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  slug: z.string(),
  priceInPaise: z.number().int().positive(),
  stockQuantity: z.number().int().nonnegative(),
  isActive: z.boolean(),
});

const productsResponseSchema = z.object({
  success: z.literal(true),
  message: z.string(),
  data: z.object({
    products: z.array(productSchema),
    pagination: z.object({
      page: z.number(),
      totalPages: z.number(),
    }),
  }),
});

const cartResponseSchema = z.object({
  success: z.literal(true),
  message: z.string(),
  data: z.object({
    items: z.array(
      z.object({
        productId: z.uuid(),
        quantity: z.number().int().positive(),
      }),
    ),
  }),
});

const orderResponseSchema = z.object({
  success: z.literal(true),
  message: z.string(),
  data: z.object({
    id: z.uuid(),
    orderNumber: z.string().min(1),
    status: z.string(),
  }),
});

const paymentResponseSchema = z.object({
  success: z.literal(true),
  message: z.string(),
  data: z.object({
    status: z.string(),
  }),
});

let currentStep = "environment validation";
let mutationStarted = false;
let createdOrderId: string | undefined;

async function confirmRun(): Promise<boolean> {
  if (!stdin.isTTY) {
    throw new Error(
      "This flow requires an interactive terminal so you can confirm its permanent order, inventory, and email side effects.",
    );
  }

  const terminal = createInterface({ input: stdin, output: stdout });

  try {
    const answer = await terminal.question(
      'Type "YES" to create and pay for this order, update it to PROCESSING, and continue: ',
    );
    return answer.trim() === "YES";
  } finally {
    terminal.close();
  }
}

async function main(): Promise<void> {
  const parsedEnv = scriptEnvSchema.safeParse(process.env);

  if (!parsedEnv.success) {
    console.error("Missing or invalid end-to-end test environment variables:");
    console.error(parsedEnv.error.flatten().fieldErrors);
    process.exitCode = 1;
    return;
  }

  const {
    API_BASE_URL,
    TEST_ADMIN_EMAIL,
    TEST_ADMIN_PASSWORD,
    ADMIN_EMAIL,
    ADMIN_PASSWORD,
    TEST_CUSTOMER_EMAIL,
    TEST_CUSTOMER_PASSWORD,
  } = parsedEnv.data;
  const adminEmail = TEST_ADMIN_EMAIL ?? ADMIN_EMAIL;
  const adminPassword = TEST_ADMIN_PASSWORD ?? ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword) {
    console.error(
      "Set TEST_ADMIN_EMAIL and TEST_ADMIN_PASSWORD, or use the existing ADMIN_EMAIL and ADMIN_PASSWORD settings.",
    );
    process.exitCode = 1;
    return;
  }

  const baseURL = API_BASE_URL.replace(/\/+$/, "");
  const adminClient = axios.create({ baseURL, timeout: 15_000 });
  const customerClient = axios.create({ baseURL, timeout: 15_000 });

  currentStep = "customer login";
  const customerLoginResponse = await customerClient.post<unknown>("auth/login", {
    email: TEST_CUSTOMER_EMAIL,
    password: TEST_CUSTOMER_PASSWORD,
  });
  const customerLogin = customerLoginResponseSchema.parse(customerLoginResponse.data);
  customerClient.defaults.headers.common.Authorization = `Bearer ${customerLogin.data.accessToken}`;
  console.log("Customer login successful.");
  console.log(`Notification recipient: ${customerLogin.data.user.email}`);

  currentStep = "administrator login";
  const adminLoginResponse = await adminClient.post<unknown>("auth/login", {
    email: adminEmail,
    password: adminPassword,
  });
  const adminLogin = adminLoginResponseSchema.parse(adminLoginResponse.data);
  adminClient.defaults.headers.common.Authorization = `Bearer ${adminLogin.data.accessToken}`;
  console.log("Administrator login successful.");

  currentStep = "finding the seeded test product";
  let page = 1;
  let selectedProduct: z.infer<typeof productSchema> | undefined;

  while (!selectedProduct) {
    const productsResponse = await adminClient.get<unknown>("products", {
      params: { page, limit: 50 },
    });
    const products = productsResponseSchema.parse(productsResponse.data);

    selectedProduct = products.data.products.find(
      (product) =>
        product.slug === "outbox-flow-test-product" &&
        product.isActive &&
        product.stockQuantity > 0,
    );

    if (selectedProduct || page >= products.data.pagination.totalPages) {
      break;
    }

    page += 1;
  }

  if (!selectedProduct) {
    throw new Error(
      'No stocked Outbox test product found. Run "npm run db:seed" to create or restock the dedicated test product, then rerun this script.',
    );
  }

  console.log("Order plan:");
  console.log(`  Product: ${selectedProduct.name} (${selectedProduct.id})`);
  console.log("  Quantity: 1");
  console.log(`  Item total: INR ${(selectedProduct.priceInPaise / 100).toFixed(2)}`);
  console.log(`  Customer email: ${customerLogin.data.user.email}`);
  console.log("  Payment: simulated SUCCESS through the payment API");
  console.warn(
    "Continuing permanently creates an order/payment for the test customer, reduces one unit of test-product stock, and can send confirmation and status-update emails to that customer. The script will not roll back or retry these operations.",
  );

  if (!(await confirmRun())) {
    console.log("Cancelled; no order was placed.");
    return;
  }

  currentStep = "checking customer cart";
  const existingCartResponse = await customerClient.get<unknown>("cart");
  const existingCart = cartResponseSchema.parse(existingCartResponse.data);

  const cartItems = existingCart.data.items;
  const alreadyPreparedTestItem =
    cartItems.length === 1 &&
    cartItems[0].productId === selectedProduct.id &&
    cartItems[0].quantity === 1;

  if (cartItems.length > 0 && !alreadyPreparedTestItem) {
    console.error(
      "The test customer's cart is not empty. Its contents were left unchanged; empty it through the app and run the script again.",
    );
    process.exitCode = 1;
    return;
  }

  mutationStarted = true;
  if (alreadyPreparedTestItem) {
    console.log("Found the test item from the previous attempt; reusing it.");
  } else {
    currentStep = "adding the test product to the customer cart";
    const addedCartResponse = await customerClient.post<unknown>("cart/items", {
      productId: selectedProduct.id,
      quantity: 1,
    });
    const addedCart = cartResponseSchema.parse(addedCartResponse.data);
    const addedItems = addedCart.data.items;

    if (
      addedItems.length !== 1 ||
      addedItems[0].productId !== selectedProduct.id ||
      addedItems[0].quantity !== 1
    ) {
      throw new Error(
        "The cart changed while preparing the test order. No order was placed; inspect the test customer's cart before continuing.",
      );
    }
  }

  currentStep = "placing the order";
  const orderResponse = await customerClient.post<unknown>(
    "orders",
    {},
    { headers: { "Idempotency-Key": randomUUID() } },
  );
  const order = orderResponseSchema.parse(orderResponse.data);
  createdOrderId = order.data.id;

  if (order.data.status !== "PENDING") {
    throw new Error(
      `Expected a newly placed order to be PENDING, received ${order.data.status}.`,
    );
  }

  console.log("Order placed:");
  console.log(`  ID: ${order.data.id}`);
  console.log(`  Order number: ${order.data.orderNumber}`);
  console.log(`  Status: ${order.data.status}`);
  console.log("Order API response:");
  console.log(JSON.stringify(orderResponse.data, null, 2));

  currentStep = "simulating successful payment";
  const paymentResponse = await customerClient.post<unknown>(
    `payments/${order.data.id}/pay`,
    { outcome: "SUCCESS" },
    { headers: { "Idempotency-Key": randomUUID() } },
  );
  const payment = paymentResponseSchema.parse(paymentResponse.data);

  if (payment.data.status !== "SUCCEEDED") {
    throw new Error(
      `Expected simulated payment to succeed, received ${payment.data.status}.`,
    );
  }

  console.log(`Payment status: ${payment.data.status}`);
  console.log("Payment API response:");
  console.log(JSON.stringify(paymentResponse.data, null, 2));

  currentStep = "updating order status through the admin API";
  const updateResponse = await adminClient.patch<unknown>(
    `admin/orders/${order.data.id}/status`,
    { status: "PROCESSING" },
  );
  const updatedOrder = orderResponseSchema.parse(updateResponse.data);

  if (updatedOrder.data.status !== "PROCESSING") {
    throw new Error(
      `Expected the order status to be PROCESSING, received ${updatedOrder.data.status}.`,
    );
  }

  console.log(`Resulting status: ${updatedOrder.data.status}`);
  console.log("Status update API response:");
  console.log(JSON.stringify(updateResponse.data, null, 2));
  console.log(
    "\nThe Outbox worker should publish the ORDER_STATUS_UPDATE event to BullMQ, and the notification worker should send the status email through EmailJS.",
  );
  console.log(`Status email recipient: ${customerLogin.data.user.email}`);
  console.log(
    'If the workers are not already running, start them with "npm run worker".',
  );
  console.log(
    'Check worker logs for "Outbox event published to notification queue" and "Order notification email sent successfully".',
  );
  console.log(
    `Run "npx prisma studio" and inspect OutboxEvent for the ORDER_STATUS_UPDATE event with aggregateId ${order.data.id}.`,
  );
}

function handleError(error: unknown): void {
  console.error(`End-to-end flow stopped during: ${currentStep}.`);

  if (axios.isAxiosError<unknown>(error)) {
    console.error("API request failed.");

    if (error.response) {
      console.error(`HTTP status: ${error.response.status}`);
      console.error("Response:", JSON.stringify(error.response.data, null, 2));
    } else {
      console.error(error.message);
    }
  } else if (error instanceof z.ZodError) {
    console.error("The API returned an unexpected response shape:");
    console.error(error.issues);
  } else {
    console.error(error);
  }

  if (mutationStarted) {
    console.error(
      createdOrderId
        ? `An order may already exist with ID ${createdOrderId}. Check its status and the test customer's cart before deciding whether to continue; do not rerun blindly.`
        : "A cart or order request may have committed. Check the test customer's cart and orders before deciding whether to continue; do not rerun blindly.",
    );
  }

  process.exitCode = 1;
}

void main().catch(handleError);
