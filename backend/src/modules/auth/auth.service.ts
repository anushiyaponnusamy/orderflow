import { createHash, randomBytes, randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";

import { AppError } from "../../common/errors/app-error.js";
import { env } from "../../config/env.js";
import type { UserRepository } from "../users/user.repository.js";
import type { LoginInput } from "./auth.types.js";
import type { RefreshSessionRepository } from "./refresh-session.repository.js";

const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function generateRefreshToken(): string {
  return randomBytes(64).toString("base64url");
}

function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function createAccessToken(user: { id: string; role: string }): string {
  const tokenOptions: SignOptions = {
    algorithm: "HS256",
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
    subject: user.id,
  };

  return jwt.sign(
    {
      userId: user.id,
      role: user.role,
    },
    env.JWT_SECRET,
    tokenOptions,
  );
}

function getSafeUser<T extends { passwordHash: string }>(user: T) {
  const { passwordHash: _passwordHash, ...safeUser } = user;
  return safeUser;
}

export class AuthService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly refreshSessionRepository: RefreshSessionRepository,
  ) {}

  async register(email: string, password: string) {
    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await this.userRepository.findByEmail(normalizedEmail);

    if (existingUser) {
      throw new AppError(409, "Email is already registered");
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await this.userRepository.createUser({
      email: normalizedEmail,
      passwordHash,
    });

    return getSafeUser(user);
  }

  async login(data: LoginInput) {
    const normalizedEmail = data.email.trim().toLowerCase();

    const user = await this.userRepository.findByEmail(normalizedEmail);

    if (!user) {
      throw new AppError(401, "Invalid email or password");
    }

    const isPasswordValid = await bcrypt.compare(data.password, user.passwordHash);

    if (!isPasswordValid) {
      throw new AppError(401, "Invalid email or password");
    }

    const refreshToken = generateRefreshToken();
    const now = new Date();

    await this.refreshSessionRepository.create({
      id: randomUUID(),
      userId: user.id,
      tokenHash: hashRefreshToken(refreshToken),
      familyId: randomUUID(),
      expiresAt: new Date(now.getTime() + REFRESH_TOKEN_TTL_MS),
    });

    return {
      user: getSafeUser(user),
      accessToken: createAccessToken(user),
      refreshToken,
    };
  }

  async refresh(refreshToken: string | undefined) {
    if (!refreshToken) {
      throw new AppError(401, "Refresh token is required");
    }

    const tokenHash = hashRefreshToken(refreshToken);

    const session = await this.refreshSessionRepository.findByTokenHash(tokenHash);

    if (!session) {
      throw new AppError(401, "Invalid refresh token");
    }

    if (session.revokedAt) {
      await this.refreshSessionRepository.revokeFamily(session.familyId);
      throw new AppError(401, "Refresh token reuse detected. Please sign in again.");
    }

    if (session.expiresAt <= new Date()) {
      await this.refreshSessionRepository.revokeByTokenHash(tokenHash);
      throw new AppError(401, "Refresh token has expired");
    }

    const replacementToken = generateRefreshToken();
    const now = new Date();

    const rotated = await this.refreshSessionRepository.rotate({
      currentSessionId: session.id,
      currentTokenHash: tokenHash,
      replacement: {
        id: randomUUID(),
        userId: session.userId,
        tokenHash: hashRefreshToken(replacementToken),
        familyId: session.familyId,
        expiresAt: new Date(now.getTime() + REFRESH_TOKEN_TTL_MS),
      },
    });

    if (!rotated) {
      await this.refreshSessionRepository.revokeFamily(session.familyId);
      throw new AppError(
        401,
        "Refresh session is no longer valid. Please sign in again.",
      );
    }

    return {
      user: getSafeUser(session.user),
      accessToken: createAccessToken(session.user),
      refreshToken: replacementToken,
    };
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) {
      return;
    }

    const session = await this.refreshSessionRepository.findByTokenHash(
      hashRefreshToken(refreshToken),
    );

    if (session) {
      await this.refreshSessionRepository.revokeFamily(session.familyId);
    }
  }
}
