
import type { PrismaClient } from "../../generated/prisma/client.js";

export async function seedProducts(prisma: PrismaClient) {
  const products = [
    {
      name: "Wireless Mouse",
      slug: "wireless-mouse",
      description: "Ergonomic wireless mouse",
      priceInPaise: 79900,
      isActive: true,
    },
    {
      name: "Mechanical Keyboard",
      slug: "mechanical-keyboard",
      description: "Mechanical keyboard with tactile switches",
      priceInPaise: 249900,
      isActive: true,
    },
    {
      name: "USB-C Hub",
      slug: "usb-c-hub",
      description: "Multi-port USB-C hub",
      priceInPaise: 149900,
      isActive: true,
    },
  ];

  for (const product of products) {
    await prisma.product.upsert({
      where: { slug: product.slug },
      update: product,
      create: product,
    });
  }

  console.log("Products seeded successfully");
}
