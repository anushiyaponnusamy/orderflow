import type { PrismaClient } from "../../../generated/prisma/client.js";

interface CreateRefreshSessionData {
  id: string;
  userId: string;
  tokenHash: string;
  familyId: string;
  expiresAt: Date;
}

interface RotateRefreshSessionData {
  currentSessionId: string;
  currentTokenHash: string;
  replacement: CreateRefreshSessionData;
}

export class RefreshSessionRepository {
  constructor(private readonly db: PrismaClient) {}

  async create(data: CreateRefreshSessionData) {
    return this.db.refreshSession.create({
      data,
    });
  }

  async findByTokenHash(tokenHash: string) {
    return this.db.refreshSession.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
  }

  async rotate(data: RotateRefreshSessionData): Promise<boolean> {
    return this.db.$transaction(async (transaction) => {
      const result = await transaction.refreshSession.updateMany({
        where: {
          id: data.currentSessionId,
          tokenHash: data.currentTokenHash,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        data: {
          revokedAt: new Date(),
          replacedByTokenId: data.replacement.id,
        },
      });

      if (result.count !== 1) {
        return false;
      }

      await transaction.refreshSession.create({
        data: data.replacement,
      });

      return true;
    });
  }

  async revokeFamily(familyId: string): Promise<void> {
    await this.db.refreshSession.updateMany({
      where: {
        familyId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  }

  async revokeByTokenHash(tokenHash: string): Promise<void> {
    await this.db.refreshSession.updateMany({
      where: {
        tokenHash,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  }
}
