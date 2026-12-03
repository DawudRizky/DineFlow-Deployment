-- AlterTable
ALTER TABLE "DiningSession" ALTER COLUMN "openedBy" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Outlet" ADD COLUMN     "convenienceMode" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "logoKey" TEXT;
