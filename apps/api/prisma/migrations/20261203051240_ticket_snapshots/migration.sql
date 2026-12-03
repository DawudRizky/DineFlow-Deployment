-- AlterTable
ALTER TABLE "Ticket" ADD COLUMN     "snapshot" JSONB NOT NULL DEFAULT '{}';

-- CreateTable
CREATE TABLE "CorrectionTicket" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "snapshot" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CorrectionTicket_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CorrectionTicket_orderId_key" ON "CorrectionTicket"("orderId");

-- AddForeignKey
ALTER TABLE "CorrectionTicket" ADD CONSTRAINT "CorrectionTicket_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
