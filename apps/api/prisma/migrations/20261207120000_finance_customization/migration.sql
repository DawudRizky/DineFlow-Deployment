-- AlterTable
ALTER TABLE "Outlet" ADD COLUMN     "receiptAddress" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "receiptEmail" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "receiptHeader" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "receiptName" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "receiptPhone" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "receiptShowLogo" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "receiptWebsite" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "PaymentAccountMapping" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "outletId" UUID NOT NULL,
    "method" TEXT NOT NULL,
    "accountId" UUID NOT NULL,

    CONSTRAINT "PaymentAccountMapping_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PaymentAccountMapping_accountId_idx" ON "PaymentAccountMapping"("accountId");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentAccountMapping_outletId_method_key" ON "PaymentAccountMapping"("outletId", "method");

-- AddForeignKey
ALTER TABLE "PaymentAccountMapping" ADD CONSTRAINT "PaymentAccountMapping_outletId_organizationId_fkey" FOREIGN KEY ("outletId", "organizationId") REFERENCES "Outlet"("id", "organizationId") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "PaymentAccountMapping" ADD CONSTRAINT "PaymentAccountMapping_accountId_outletId_organizationId_fkey" FOREIGN KEY ("accountId", "outletId", "organizationId") REFERENCES "FinancialAccount"("id", "outletId", "organizationId") ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE "PaymentAccountMapping" ADD CONSTRAINT payment_mapping_method_valid CHECK (method IN ('CASH','QRIS_MANUAL','CARD_MANUAL','TRANSFER_MANUAL'));
