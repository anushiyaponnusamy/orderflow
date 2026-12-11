import type { Server as HttpServer } from "node:http";
import jwt from "jsonwebtoken";
import { Server } from "socket.io";

import { env } from "../config/env.js";
import { UserRole } from "../../generated/prisma/client.js";

let socketServer: Server | null = null;

export function initializeSocketServer(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: env.CLIENT_URL,
      methods: ["GET", "POST"],
    },
  });

  io.use((socket, next) => {
    const tokenValue: unknown = socket.handshake.auth.token;

    if (typeof tokenValue !== "string" || !tokenValue.trim()) {
      next(new Error("Authentication token is required"));
      return;
    }

    const token = tokenValue.startsWith("Bearer ")
      ? tokenValue.slice("Bearer ".length)
      : tokenValue;

    try {
      const decoded = jwt.verify(token, env.JWT_SECRET);

      if (
        typeof decoded === "string" ||
        typeof decoded.userId !== "string" ||
        typeof decoded.role !== "string" ||
        !Object.values(UserRole).includes(decoded.role as UserRole)
      ) {
        next(new Error("Invalid authentication token"));
        return;
      }

      socket.data.userId = decoded.userId;
      socket.data.role = decoded.role as UserRole;

      next();
    } catch {
      next(new Error("Invalid or expired authentication token"));
    }
  });

  io.on("connection", (socket) => {
    const userId = socket.data.userId as string;

    // Each authenticated customer joins only their own private room.
    socket.join(`user:${userId}`);
  });

  socketServer = io;

  return io;
}

export function getSocketServer(): Server {
  if (!socketServer) {
    throw new Error("Socket.IO server has not been initialized");
  }

  return socketServer;
}
