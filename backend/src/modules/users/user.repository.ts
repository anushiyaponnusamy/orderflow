import type { PrismaClient } from "../../../generated/prisma/client.js";

import type { CreateUserData } from "./user.types.js";

export class UserRepository {
  constructor(private readonly db: PrismaClient) {}

  async findByEmail(email: string) {
    return this.db.user.findUnique({
      where: {
        email,
      },
    });
  }

  async createUser(data: CreateUserData) {
    return this.db.user.create({
      data,
    });
  }
}
