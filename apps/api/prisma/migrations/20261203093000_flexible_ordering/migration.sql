-- A sale may be takeaway, without inventing a physical table.
ALTER TABLE "DiningSession" ALTER COLUMN "tableId" DROP NOT NULL;
ALTER TABLE "Outlet" ALTER COLUMN "convenienceMode" SET DEFAULT true;
-- Simplified QR ordering is the default; owners may opt back into code protection.
UPDATE "Outlet" SET "convenienceMode" = true;
