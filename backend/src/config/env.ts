import "dotenv/config";
import { z } from "zod";

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),

    PORT: z.coerce.number().int().positive().default(5000),

    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
    REDIS_URL: z.string().min(1, "REDIS_URL is required"),

    JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),

    JWT_EXPIRES_IN: z.enum(["5m", "15m", "30m", "1h", "2h"]).default("15m"),

    ADMIN_EMAIL: z.string().email("ADMIN_EMAIL must be a valid email address"),

    ADMIN_PASSWORD: z
      .string()
      .min(8, "ADMIN_PASSWORD must be at least 8 characters")
      .max(72, "ADMIN_PASSWORD must not exceed 72 characters"),

    API_BASE_URL: z
      .string()
      .url("API_BASE_URL must be a valid URL")
      .default("http://localhost:5000/api"),

    TEST_ADMIN_EMAIL: z.string().email().optional(),
    TEST_ADMIN_PASSWORD: z.string().min(1).optional(),
    TEST_CUSTOMER_EMAIL: z.string().email().optional(),
    TEST_CUSTOMER_PASSWORD: z.string().min(1).optional(),

    CLIENT_URL: z
      .string()
      .url("CLIENT_URL must be a valid URL")
      .default("http://localhost:5173"),

    EMAILJS_SERVICE_ID: z.string().optional(),
    EMAILJS_PUBLIC_KEY: z.string().optional(),
    EMAILJS_PRIVATE_KEY: z.string().optional(),

    EMAILJS_ORDER_CONFIRMATION_TEMPLATE_ID: z.string().optional(),
    EMAILJS_ORDER_STATUS_TEMPLATE_ID: z.string().optional(),
    RAZORPAY_KEY_ID: z.string().optional(),
    RAZORPAY_KEY_SECRET: z.string().optional(),
    RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV !== "production") {
      return;
    }
    for (const key of [
      "RAZORPAY_KEY_ID",
      "RAZORPAY_KEY_SECRET",
      "RAZORPAY_WEBHOOK_SECRET",
    ] as const) {
      if (!process.env[key]) {
        ctx.addIssue({
          code: "custom",
          path: [key],
          message: `${key} is required in production`,
        });
      }
    }
    for (const key of [
      "EMAILJS_SERVICE_ID",
      "EMAILJS_PUBLIC_KEY",
      "EMAILJS_PRIVATE_KEY",
      "EMAILJS_ORDER_CONFIRMATION_TEMPLATE_ID",
      "EMAILJS_ORDER_STATUS_TEMPLATE_ID",
    ] as const) {
      if (!process.env[key]) {
        ctx.addIssue({
          code: "custom",
          path: [key],
          message: `${key} is required in production`,
        });
      }
    }
    for (const key of ["API_BASE_URL", "CLIENT_URL"] as const) {
      if (!process.env[key]) {
        ctx.addIssue({
          code: "custom",
          path: [key],
          message: `${key} must be explicitly configured in production`,
        });
      }
    }
  });

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error("Invalid environment configuration:");
  console.error(parsedEnv.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsedEnv.data;
