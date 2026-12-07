-- Revision changes follow every authorization edit, including legacy staff APIs.
CREATE FUNCTION advance_member_access_revision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF ROW(NEW.role,NEW.active,NEW."customPermissions",NEW.permissions,NEW."accountScope",NEW."accountIds")
 IS DISTINCT FROM ROW(OLD.role,OLD.active,OLD."customPermissions",OLD.permissions,OLD."accountScope",OLD."accountIds")
 THEN NEW."accessRevision" := OLD."accessRevision" + 1; END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER member_access_revision BEFORE UPDATE ON "Membership"
 FOR EACH ROW EXECUTE FUNCTION advance_member_access_revision();
