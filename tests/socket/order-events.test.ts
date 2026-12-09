import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { Server } from "socket.io";
import { io as createClient, type Socket } from "socket.io-client";
import jwt from "jsonwebtoken";

import { env } from "../../src/config/env.js";
import { UserRole } from "../../generated/prisma/client.js";
import { initializeSocketServer } from "../../src/socket/socket.js";
import { emitOrderStatusUpdate } from "../../src/socket/order-events.js";

describe("Order event publisher", () => {
  let httpServer: ReturnType<typeof createServer>;
  let socketServer: Server;
  let clientSocket: Socket;
  let serverUrl: string;

  const userId = "customer-123";

  beforeAll(async () => {
    httpServer = createServer();
    socketServer = initializeSocketServer(httpServer);

    await new Promise<void>((resolve) => {
      httpServer.listen(0, resolve);
    });

    const address = httpServer.address() as AddressInfo;
    serverUrl = `http://localhost:${address.port}`;

    const token = jwt.sign(
      {
        userId,
        role: UserRole.CUSTOMER,
      },
      env.JWT_SECRET,
      { expiresIn: "5m" },
    );

    clientSocket = createClient(serverUrl, {
      auth: { token },
      reconnection: false,
    });

    await new Promise<void>((resolve, reject) => {
      clientSocket.once("connect", resolve);
      clientSocket.once("connect_error", reject);
    });
  });

  afterAll(async () => {
    clientSocket?.disconnect();

    await new Promise<void>((resolve) => {
      socketServer.close(() => resolve());
    });
  });

  it("delivers order status updates to the correct customer", async () => {
    const update = {
      orderId: "order-123",
      orderNumber: "ORD-001",
      status: "PROCESSING",
      updatedAt: "2026-12-08T10:00:00.000Z",
    };

    const eventPromise = new Promise<typeof update>((resolve) => {
      clientSocket.once("order:status-updated", resolve);
    });

    emitOrderStatusUpdate(userId, update);

    await expect(eventPromise).resolves.toEqual(update);
  });

  it("does not deliver an update to a different customer's room", async () => {
    let received = false;

    clientSocket.once("order:status-updated", () => {
      received = true;
    });

    emitOrderStatusUpdate("another-customer", {
      orderId: "order-456",
      orderNumber: "ORD-002",
      status: "SHIPPED",
      updatedAt: "2026-12-08T11:00:00.000Z",
    });

    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(received).toBe(false);
  });

  it("rejects publishing when the customer ID is empty", () => {
    expect(() =>
      emitOrderStatusUpdate("", {
        orderId: "order-123",
        orderNumber: "ORD-001",
        status: "PROCESSING",
        updatedAt: "2026-12-08T10:00:00.000Z",
      }),
    ).toThrow("User ID is required to publish an order update");
  });
});
