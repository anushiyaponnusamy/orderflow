-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "estimatedDeliveryEndAt" TIMESTAMP(3),
ADD COLUMN     "estimatedDeliveryStartAt" TIMESTAMP(3);
