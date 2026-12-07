-- CreateTable
CREATE TABLE "PaymentRefund" (
    "id" UUID NOT NULL,
    "paymentId" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "outletId" UUID NOT NULL,
    "journalId" UUID NOT NULL,
    "amount" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "reference" TEXT NOT NULL DEFAULT '',
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentRefund_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JournalAttachment" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "outletId" UUID NOT NULL,
    "journalId" UUID NOT NULL,
    "filename" TEXT NOT NULL,
    "digest" TEXT NOT NULL,
    "bytes" INTEGER NOT NULL,
    "content" BYTEA NOT NULL,
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JournalAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PaymentRefund_journalId_key" ON "PaymentRefund"("journalId");

-- CreateIndex
CREATE INDEX "PaymentRefund_paymentId_idx" ON "PaymentRefund"("paymentId");

-- CreateIndex
CREATE INDEX "PaymentRefund_outletId_createdAt_idx" ON "PaymentRefund"("outletId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentRefund_journalId_outletId_organizationId_key" ON "PaymentRefund"("journalId", "outletId", "organizationId");

-- CreateIndex
CREATE INDEX "JournalAttachment_outletId_idx" ON "JournalAttachment"("outletId");

-- CreateIndex
CREATE UNIQUE INDEX "JournalAttachment_journalId_digest_key" ON "JournalAttachment"("journalId", "digest");

-- AddForeignKey
ALTER TABLE "PaymentRefund" ADD CONSTRAINT "PaymentRefund_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentRefund" ADD CONSTRAINT "PaymentRefund_journalId_outletId_organizationId_fkey" FOREIGN KEY ("journalId", "outletId", "organizationId") REFERENCES "Journal"("id", "outletId", "organizationId") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "JournalAttachment" ADD CONSTRAINT "JournalAttachment_journalId_outletId_organizationId_fkey" FOREIGN KEY ("journalId", "outletId", "organizationId") REFERENCES "Journal"("id", "outletId", "organizationId") ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE "Journal" DROP CONSTRAINT classification_valid;
ALTER TABLE "Journal" ADD CONSTRAINT classification_valid CHECK (classification IN ('OPENING','SALES','INCOME','EXPENSE','CAPITAL','WITHDRAWAL','LOAN','REPAYMENT','TRANSFER','FEE','SETTLEMENT','REVERSAL','REFUND'));
ALTER TABLE "PaymentRefund" ADD CONSTRAINT refund_amount_valid CHECK (amount > 0 AND amount <= 2000000000);
ALTER TABLE "JournalAttachment" ADD CONSTRAINT attachment_size_valid CHECK (bytes=octet_length(content) AND bytes>0 AND bytes<=8388608);
CREATE TRIGGER refund_immutable BEFORE UPDATE OR DELETE ON "PaymentRefund" FOR EACH ROW EXECUTE FUNCTION immutable_ledger();
CREATE TRIGGER attachment_immutable BEFORE UPDATE OR DELETE ON "JournalAttachment" FOR EACH ROW EXECUTE FUNCTION immutable_ledger();

CREATE FUNCTION validate_payment_refund() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE paid integer; used numeric; original_outlet uuid;
BEGIN
 PERFORM 1 FROM "Payment" WHERE id=NEW."paymentId" FOR UPDATE;
 SELECT b.total,b."outletId" INTO paid,original_outlet FROM "Payment" p JOIN "Bill" b ON b.id=p."billId"
 WHERE p.id=NEW."paymentId" AND p.status='SUCCEEDED' AND b.status='PAID';
 SELECT COALESCE(sum(amount),0) INTO used FROM "PaymentRefund" WHERE "paymentId"=NEW."paymentId";
 IF paid IS NULL OR original_outlet<>NEW."outletId" OR used+NEW.amount>paid THEN
   RAISE EXCEPTION 'Refund exceeds payment or tenant scope';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM "Journal" WHERE id=NEW."journalId" AND classification='REFUND' AND source='POS_REFUND' AND "sourceId"='refund:'||NEW.id::text)
 THEN RAISE EXCEPTION 'Refund requires its own linked journal'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER refund_payment_valid BEFORE INSERT ON "PaymentRefund" FOR EACH ROW EXECUTE FUNCTION validate_payment_refund();

CREATE FUNCTION refund_journal_complete() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE expected integer; actual numeric;
BEGIN
 IF NEW.classification='REFUND' THEN
  SELECT amount INTO expected FROM "PaymentRefund" WHERE "journalId"=NEW.id;
  SELECT -COALESCE(sum(e.amount),0) INTO actual FROM "LedgerEntry" e JOIN "FinancialAccount" a ON a.id=e."accountId" WHERE e."journalId"=NEW.id AND a.type<>'COUNTERPART';
  IF expected IS NULL OR expected<>actual THEN RAISE EXCEPTION 'Refund journal must match its refund amount'; END IF;
 END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER refund_journal_valid AFTER INSERT ON "Journal" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION refund_journal_complete();
