-- CreateTable
CREATE TABLE "CaptchaRedemption" (
    "tokenHash" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CaptchaRedemption_pkey" PRIMARY KEY ("tokenHash")
);

-- CreateIndex
CREATE INDEX "CaptchaRedemption_expiresAt_idx" ON "CaptchaRedemption"("expiresAt");

