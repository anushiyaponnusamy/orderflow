-- DropIndex
DROP INDEX "OutboxEvent_createdAt_idx";

-- DropIndex
DROP INDEX "OutboxEvent_eventStatus_availableAt_idx";

-- CreateIndex
CREATE INDEX "OutboxEvent_eventStatus_availableAt_createdAt_idx" ON "OutboxEvent"("eventStatus", "availableAt", "createdAt");

-- CreateIndex
CREATE INDEX "OutboxEvent_eventStatus_lockedAt_idx" ON "OutboxEvent"("eventStatus", "lockedAt");

-- CreateIndex
CREATE INDEX "Product_isActive_createdAt_idx" ON "Product"("isActive", "createdAt");
