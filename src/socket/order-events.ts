import { getSocketServer } from "./socket.js";

export interface OrderStatusUpdate {
  orderId: string;
  orderNumber: string;
  status: string;
  updatedAt: string;
}

export function emitOrderStatusUpdate(userId: string, update: OrderStatusUpdate): void {
  if (!userId) {
    throw new Error("User ID is required to publish an order update");
  }

  getSocketServer().to(`user:${userId}`).emit("order:status-updated", update);
}
