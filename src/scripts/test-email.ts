
import "dotenv/config";

import { sendOrderConfirmationEmail } from "../services/email.service.js";

async function main() {
  try {
    const result = await sendOrderConfirmationEmail({
      orderId: "test-order-123",
      orderNumber: "ORD-TEST-123",
      email: process.env.RESEND_TEST_EMAIL ?? "",
    });

    console.log("Test email accepted by Resend:", result?.id);
  } catch (error) {
    console.error("Test email failed:", error);
    process.exitCode = 1;
  }
}

void main();
