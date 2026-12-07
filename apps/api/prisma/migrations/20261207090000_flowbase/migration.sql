-- AlterTable
ALTER TABLE "Organization" ADD COLUMN     "businessType" TEXT NOT NULL DEFAULT 'GENERAL',
ADD COLUMN     "coverKey" TEXT,
ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'IDR',
ADD COLUMN     "description" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "logoKey" TEXT,
ADD COLUMN     "modules" TEXT[] DEFAULT ARRAY['POS', 'QR_ORDERING', 'TABLES', 'KITCHEN']::TEXT[],
ADD COLUMN     "primaryColor" TEXT NOT NULL DEFAULT '#245c48',
ADD COLUMN     "secondaryColor" TEXT NOT NULL DEFAULT '#e8f0eb',
ADD COLUMN     "tagline" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "timezone" TEXT NOT NULL DEFAULT 'Asia/Jakarta';

-- AlterTable
ALTER TABLE "StaffSession" ADD COLUMN     "outletId" UUID;

-- CreateTable
CREATE TABLE "Membership" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "outletId" UUID NOT NULL,
    "role" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Membership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinancialAccount" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "outletId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "systemKey" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "FinancialAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinanceCategory" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "outletId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "FinanceCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Journal" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "outletId" UUID NOT NULL,
    "classification" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "reference" TEXT NOT NULL DEFAULT '',
    "effectiveAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" UUID NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'MANUAL',
    "sourceId" TEXT,
    "reversalOfId" UUID,
    "categoryId" UUID,

    CONSTRAINT "Journal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LedgerEntry" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "outletId" UUID NOT NULL,
    "journalId" UUID NOT NULL,
    "accountId" UUID NOT NULL,
    "amount" BIGINT NOT NULL,

    CONSTRAINT "LedgerEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Membership_outletId_active_idx" ON "Membership"("outletId", "active");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_userId_outletId_key" ON "Membership"("userId", "outletId");

-- CreateIndex
CREATE INDEX "FinancialAccount_outletId_active_idx" ON "FinancialAccount"("outletId", "active");

-- CreateIndex
CREATE UNIQUE INDEX "FinancialAccount_outletId_systemKey_key" ON "FinancialAccount"("outletId", "systemKey");

-- CreateIndex
CREATE UNIQUE INDEX "FinancialAccount_id_outletId_organizationId_key" ON "FinancialAccount"("id", "outletId", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "FinanceCategory_id_outletId_organizationId_key" ON "FinanceCategory"("id", "outletId", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "FinanceCategory_outletId_name_key" ON "FinanceCategory"("outletId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Journal_sourceId_key" ON "Journal"("sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "Journal_reversalOfId_key" ON "Journal"("reversalOfId");

-- CreateIndex
CREATE INDEX "Journal_outletId_effectiveAt_idx" ON "Journal"("outletId", "effectiveAt");

-- CreateIndex
CREATE UNIQUE INDEX "Journal_id_outletId_organizationId_key" ON "Journal"("id", "outletId", "organizationId");

-- CreateIndex
CREATE INDEX "LedgerEntry_accountId_journalId_idx" ON "LedgerEntry"("accountId", "journalId");

-- CreateIndex
CREATE UNIQUE INDEX "Outlet_id_organizationId_key" ON "Outlet"("id", "organizationId");

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_outletId_fkey" FOREIGN KEY ("outletId") REFERENCES "Outlet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinancialAccount" ADD CONSTRAINT "FinancialAccount_outletId_organizationId_fkey" FOREIGN KEY ("outletId", "organizationId") REFERENCES "Outlet"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceCategory" ADD CONSTRAINT "FinanceCategory_outletId_organizationId_fkey" FOREIGN KEY ("outletId", "organizationId") REFERENCES "Outlet"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Journal" ADD CONSTRAINT "Journal_outletId_organizationId_fkey" FOREIGN KEY ("outletId", "organizationId") REFERENCES "Outlet"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Journal" ADD CONSTRAINT "Journal_reversalOfId_outletId_organizationId_fkey" FOREIGN KEY ("reversalOfId", "outletId", "organizationId") REFERENCES "Journal"("id", "outletId", "organizationId") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Journal" ADD CONSTRAINT "Journal_categoryId_outletId_organizationId_fkey" FOREIGN KEY ("categoryId", "outletId", "organizationId") REFERENCES "FinanceCategory"("id", "outletId", "organizationId") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_journalId_outletId_organizationId_fkey" FOREIGN KEY ("journalId", "outletId", "organizationId") REFERENCES "Journal"("id", "outletId", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_accountId_outletId_organizationId_fkey" FOREIGN KEY ("accountId", "outletId", "organizationId") REFERENCES "FinancialAccount"("id", "outletId", "organizationId") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- Legacy users retain their original outlet membership. New workspace memberships
-- are managed separately; User.outletId is only a compatibility home outlet.
ALTER TABLE "User" DROP CONSTRAINT "staff_role_valid";
ALTER TABLE "User" ADD CONSTRAINT "staff_role_valid" CHECK ("role" IN ('OWNER','CASHIER','KITCHEN','MANAGER','FINANCE','VIEWER'));
ALTER TABLE "Membership" ADD CONSTRAINT "membership_role_valid" CHECK ("role" IN ('OWNER','CASHIER','KITCHEN','MANAGER','FINANCE','VIEWER'));
INSERT INTO "Membership" (id,"userId","outletId",role,active) SELECT gen_random_uuid(),id,"outletId",role,active FROM "User";
CREATE FUNCTION sync_legacy_membership() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO "Membership" (id,"userId","outletId",role,active) VALUES (gen_random_uuid(),NEW.id,NEW."outletId",NEW.role,NEW.active)
 ON CONFLICT ("userId","outletId") DO UPDATE SET role=EXCLUDED.role, active=EXCLUDED.active;
 RETURN NEW;
END $$;
CREATE TRIGGER legacy_membership AFTER INSERT OR UPDATE OF role,active ON "User" FOR EACH ROW EXECUTE FUNCTION sync_legacy_membership();
ALTER TABLE "FinancialAccount" ADD CONSTRAINT account_type_valid CHECK (type IN ('CASH','BANK','WALLET','CLEARING','COUNTERPART'));
ALTER TABLE "LedgerEntry" ADD CONSTRAINT entry_amount_valid CHECK (amount <> 0 AND abs(amount) <= 2000000000);
ALTER TABLE "Journal" ADD CONSTRAINT classification_valid CHECK (classification IN ('OPENING','SALES','INCOME','EXPENSE','CAPITAL','WITHDRAWAL','LOAN','REPAYMENT','TRANSFER','FEE','SETTLEMENT','REVERSAL'));
CREATE FUNCTION immutable_ledger() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Posted financial records are immutable'; END $$;
CREATE TRIGGER journal_immutable BEFORE UPDATE OR DELETE ON "Journal" FOR EACH ROW EXECUTE FUNCTION immutable_ledger();
CREATE TRIGGER entry_immutable BEFORE UPDATE OR DELETE ON "LedgerEntry" FOR EACH ROW EXECUTE FUNCTION immutable_ledger();
CREATE FUNCTION check_balanced_journal() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE journal_id uuid; entry_count integer; total numeric;
BEGIN
 IF TG_TABLE_NAME = 'Journal' THEN journal_id := NEW.id; ELSE journal_id := NEW."journalId"; END IF;
 SELECT count(*),coalesce(sum(amount),0) INTO entry_count,total FROM "LedgerEntry" WHERE "journalId"=journal_id;
 IF entry_count < 2 OR total <> 0 THEN RAISE EXCEPTION 'Journal must have at least two balanced entries'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER journal_balanced AFTER INSERT ON "Journal" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_balanced_journal();
CREATE CONSTRAINT TRIGGER entries_balanced AFTER INSERT ON "LedgerEntry" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_balanced_journal();

-- Prevent appending entries to an already committed journal.
CREATE FUNCTION entries_same_transaction() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM "Journal" WHERE id=NEW."journalId" AND xmin::text=(txid_current()%4294967296)::text) THEN
  RAISE EXCEPTION 'Entries must be inserted with their journal';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER entry_same_transaction BEFORE INSERT ON "LedgerEntry" FOR EACH ROW EXECUTE FUNCTION entries_same_transaction();
