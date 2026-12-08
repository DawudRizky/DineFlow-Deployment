-- AlterTable
ALTER TABLE "AccountActivation" ADD COLUMN     "attempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "deliveredAt" TIMESTAMP(3),
ADD COLUMN     "deliveryLeaseUntil" TIMESTAMP(3),
ADD COLUMN     "emailRequestedAt" TIMESTAMP(3),
ADD COLUMN     "encryptedToken" TEXT,
ADD COLUMN     "lastErrorCode" TEXT,
ADD COLUMN     "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "revokedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "PasswordReset" ADD COLUMN     "deliveryLeaseUntil" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "AccountActivation_deliveredAt_nextAttemptAt_idx" ON "AccountActivation"("deliveredAt", "nextAttemptAt");

