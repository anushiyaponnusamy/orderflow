import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";
import { env } from "../src/config/env.js";
import { seedProducts } from "./seed/product.seed.js";
import { seedAdmin } from "./seed/admin.seed.js";
import { seedOutboxCustomer } from "./seed/outbox-customer.seed.js";

const adapter = new PrismaPg({
  connectionString: env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

async function main() {
  await seedProducts(prisma);
  await seedAdmin(prisma);
  await seedOutboxCustomer(prisma);
}

main()
  .catch((error: unknown) => {
    console.error("Database seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
