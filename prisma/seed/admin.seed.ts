
import bcrypt from "bcryptjs";
import { UserRole, type PrismaClient } from "../../generated/prisma/client.js";


export async function seedAdmin(prisma: PrismaClient) {
  const email = process.env["ADMIN_EMAIL"]?.trim().toLowerCase();
  const password = process.env["ADMIN_PASSWORD"];

  if (!email || !password) {
    throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD are required");
  }

  if (password.length < 8 || password.length > 72) {
    throw new Error("Admin password must be between 8 and 72 characters");
  }

  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    if (existingUser.role !== UserRole.ADMIN) {
      throw new Error("The configured admin email belongs to a non-admin user");
    }

    console.log("Admin account already exists");
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await prisma.user.create({
    data: {
      email,
      passwordHash,
      role: UserRole.ADMIN,
    },
  });

  console.log("Admin account created successfully");
}
