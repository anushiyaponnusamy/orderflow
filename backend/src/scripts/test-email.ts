import "dotenv/config";

import { sendOrderConfirmationEmail } from "../services/email.service.js";

async function main() {
  const email = process.env.EMAILJS_TEST_EMAIL;

  if (!email) {
    throw new Error("EMAILJS_TEST_EMAIL is missing from environment configuration");
  }

  try {
    const result = await sendOrderConfirmationEmail({
      orderId: "test-order-123",
      orderNumber: "ORD-TEST-123",
      email,
      customerName: "OrderFlow Test Customer",
    });

    console.log("Test email accepted by EmailJS:", result.status);
    console.log("EmailJS response:", result.text);
  } catch (error) {
    console.error("Test email failed:", error);
    process.exitCode = 1;
  }
}

void main();
