import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";
import { env } from "../src/config/env.js";

const adapter = new PrismaPg({
  connectionString: env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

const products = [
  {
    name: "Wireless Mouse",
    slug: "wireless-mouse",
    description: "A reliable wireless mouse for everyday work.",
    priceInPaise: 79900,
  },
  {
    name: "Mechanical Keyboard",
    slug: "mechanical-keyboard",
    description: "A mechanical keyboard for typing and productivity.",
    priceInPaise: 249900,
  },
  {
    name: "USB-C Hub",
    slug: "usb-c-hub",
    description: "A multi-port USB-C hub for laptops.",
    priceInPaise: 159900,
  },
];

async function main() {
  for (const product of products) {
    await prisma.product.upsert({
      where: {
        slug: product.slug,
      },
      update: product,
      create: product,
    });
  }

  console.log("OrderFlow sample products seeded successfully.");
}

main()
  .catch((error: unknown) => {
    console.error("Seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
