import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import { AppError } from "../../common/errors/app-error.js";
import { env } from "../../config/env.js";
import type { UserRepository } from "../users/user.repository.js";
import type { LoginInput } from "./auth.types.js";

export class AuthService {
  constructor(private readonly userRepository: UserRepository) {}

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

    const { passwordHash: _passwordHash, ...safeUser } = user;

    return safeUser;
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

    const tokenOptions: SignOptions = {
      algorithm: "HS256",
      expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
      subject: user.id,
    };

    const accessToken = jwt.sign(
      {
        userId: user.id,
        role: user.role,
      },
      env.JWT_SECRET,
      tokenOptions,
    );

    const { passwordHash: _passwordHash, ...safeUser } = user;

    return {
      user: safeUser,
      accessToken,
    };
  }
}
