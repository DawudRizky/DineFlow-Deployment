CREATE TABLE "Homepage" (
  "organizationId" UUID NOT NULL,
  "draft" JSONB NOT NULL,
  "published" JSONB,
  "previous" JSONB,
  "revision" INTEGER NOT NULL DEFAULT 0,
  "publishedRevision" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "Homepage_pkey" PRIMARY KEY ("organizationId"),
  CONSTRAINT "Homepage_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
ALTER TABLE "Membership" ADD COLUMN "dashboardLayout" JSONB;
CREATE INDEX "Order_guestId_createdAt_idx" ON "Order"("guestId", "createdAt");
CREATE INDEX "Order_outletId_status_createdAt_idx" ON "Order"("outletId", "status", "createdAt");
