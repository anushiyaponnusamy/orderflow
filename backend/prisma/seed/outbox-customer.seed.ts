import bcrypt from "bcryptjs";
import { UserRole, type PrismaClient } from "../../generated/prisma/client.js";
import { z } from "zod";

const outboxCustomerEnvSchema = z.object({
  TEST_CUSTOMER_EMAIL: z.string().email(),
  TEST_CUSTOMER_PASSWORD: z.string().min(8).max(72),
});

export async function seedOutboxCustomer(prisma: PrismaClient): Promise<void> {
  if (
    process.env["TEST_CUSTOMER_EMAIL"] === undefined &&
    process.env["TEST_CUSTOMER_PASSWORD"] === undefined
  ) {
    console.log("Skipping Outbox test customer; credentials are not configured.");
    return;
  }

  const parsedEnv = outboxCustomerEnvSchema.safeParse(process.env);

  if (!parsedEnv.success) {
    throw new Error(
      `Invalid Outbox test customer configuration: ${JSON.stringify(parsedEnv.error.flatten().fieldErrors)}`,
    );
  }

  const email = parsedEnv.data.TEST_CUSTOMER_EMAIL.trim().toLowerCase();
  const existingUser = await prisma.user.findUnique({ where: { email } });

  if (existingUser) {
    if (existingUser.role !== UserRole.CUSTOMER) {
      throw new Error(
        "TEST_CUSTOMER_EMAIL already belongs to a non-customer account; no account was changed.",
      );
    }

    console.log("Outbox test customer already exists; existing account was not changed.");
    return;
  }

  const passwordHash = await bcrypt.hash(parsedEnv.data.TEST_CUSTOMER_PASSWORD, 12);

  await prisma.user.create({
    data: {
      email,
      passwordHash,
      role: UserRole.CUSTOMER,
    },
  });

  console.log("Outbox test customer created successfully.");
}
