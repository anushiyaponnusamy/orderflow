import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, type Server as HttpServer } from "node:http";
import type { AddressInfo } from "node:net";
import jwt from "jsonwebtoken";
import { io as createClient, type Socket } from "socket.io-client";
import type { Server } from "socket.io";

import { env } from "../../src/config/env.js";
import { UserRole } from "../../generated/prisma/client.js";
import { initializeSocketServer } from "../../src/socket/socket.js";

describe("Socket.IO authentication", () => {
  let httpServer: HttpServer;
  let io: Server;
  let port: number;

  const userId = "user-123";

  function createToken(payload: { userId: string; role: string }) {
    return jwt.sign(payload, env.JWT_SECRET, {
      expiresIn: "15m",
    });
  }

  function connectClient(token?: string): Socket {
    return createClient(`http://localhost:${port}`, {
      auth: token ? { token } : {},
      transports: ["websocket"],
      reconnection: false,
      forceNew: true,
    });
  }

  beforeAll(async () => {
    httpServer = createServer();

    io = initializeSocketServer(httpServer);

    await new Promise<void>((resolve) => {
      httpServer.listen(0, "127.0.0.1", () => {
        const address = httpServer.address() as AddressInfo;
        port = address.port;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => {
      io.close(() => resolve());
    });
  });

  it("should connect with a valid JWT and join its private room", async () => {
    const token = createToken({
      userId,
      role: UserRole.CUSTOMER,
    });

    const client = connectClient(token);

    try {
      await new Promise<void>((resolve, reject) => {
        client.once("connect", resolve);
        client.once("connect_error", reject);
      });

      expect(client.connected).toBe(true);

      const serverSocket = io.sockets.sockets.get(client.id!);

      expect(serverSocket).toBeDefined();
      expect(serverSocket?.data.userId).toBe(userId);
      expect(serverSocket?.data.role).toBe(UserRole.CUSTOMER);
      expect(serverSocket?.rooms.has(`user:${userId}`)).toBe(true);
    } finally {
      client.disconnect();
    }
  });

  it("should reject a connection without a token", async () => {
    const client = connectClient();

    try {
      const error = await new Promise<Error>((resolve) => {
        client.once("connect_error", resolve);
      });

      expect(error.message).toBe("Authentication token is required");
      expect(client.connected).toBe(false);
    } finally {
      client.disconnect();
    }
  });

  it("should reject an invalid JWT", async () => {
    const client = connectClient("invalid-token");

    try {
      const error = await new Promise<Error>((resolve) => {
        client.once("connect_error", resolve);
      });

      expect(error.message).toBe("Invalid or expired authentication token");
      expect(client.connected).toBe(false);
    } finally {
      client.disconnect();
    }
  });

  it("should reject an expired JWT", async () => {
    const token = jwt.sign(
      {
        userId,
        role: UserRole.CUSTOMER,
      },
      env.JWT_SECRET,
      {
        expiresIn: -1,
      },
    );

    const client = connectClient(token);

    try {
      const error = await new Promise<Error>((resolve) => {
        client.once("connect_error", resolve);
      });

      expect(error.message).toBe("Invalid or expired authentication token");
      expect(client.connected).toBe(false);
    } finally {
      client.disconnect();
    }
  });

  it("should reject a JWT with an invalid role", async () => {
    const token = createToken({
      userId,
      role: "SUPER_ADMIN",
    });

    const client = connectClient(token);

    try {
      const error = await new Promise<Error>((resolve) => {
        client.once("connect_error", resolve);
      });

      expect(error.message).toBe("Invalid authentication token");
      expect(client.connected).toBe(false);
    } finally {
      client.disconnect();
    }
  });
});
