-- AlterTable
ALTER TABLE "Membership" ADD COLUMN     "accessRevision" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "accountIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "accountScope" TEXT NOT NULL DEFAULT 'ALL',
ADD COLUMN     "customPermissions" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "permissions" TEXT[] DEFAULT ARRAY[]::TEXT[];

ALTER TABLE "Membership" ALTER COLUMN "permissions" SET NOT NULL,
 ALTER COLUMN "accountIds" SET NOT NULL,
 ADD CONSTRAINT "Membership_account_scope_check" CHECK ("accountScope" IN ('ALL','SELECTED')),
 ADD CONSTRAINT "Membership_access_revision_check" CHECK ("accessRevision" >= 0),
 ADD CONSTRAINT "Membership_account_limit_check" CHECK (cardinality("accountIds") <= 100);

CREATE FUNCTION validate_member_accounts() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS (SELECT 1 FROM unnest(NEW."accountIds") x WHERE NOT EXISTS
   (SELECT 1 FROM "FinancialAccount" a WHERE a.id::text=x AND a."outletId"=NEW."outletId" AND a.type<>'COUNTERPART'))
 THEN RAISE EXCEPTION 'Member accounts must belong to the same outlet'; END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER member_accounts_scope BEFORE INSERT OR UPDATE OF "accountIds", "outletId" ON "Membership"
 FOR EACH ROW EXECUTE FUNCTION validate_member_accounts();
