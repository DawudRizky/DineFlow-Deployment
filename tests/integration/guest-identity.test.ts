import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Database } from "../../apps/api/src/core/database";
import { hash } from "../../apps/api/src/core/commands";
import { resolveGuest } from "../../apps/api/src/auth/guest-identity";
import { testDatabaseUrl } from "../support/database";

test("guest identity shares exclusive expiry and transaction lookup", async () => {
  const db = new Database({ datasources: { db: { url: testDatabaseUrl() } } });
  try {
    await db.serial(async (tx) => {
      const organization = await tx.organization.create({
        data: { name: "Guest identity test" },
      });
      const outlet = await tx.outlet.create({
        data: {
          organizationId: organization.id,
          name: "Test",
          slug: randomUUID(),
        },
      });
      const table = await tx.diningTable.create({
        data: { outletId: outlet.id, label: "test", token: randomUUID() },
      });
      const expiresAt = new Date("2030-01-01T00:00:00Z");
      const session = await tx.diningSession.create({
        data: {
          tableId: table.id,
          outletId: outlet.id,
          joinCodeHash: "fixture",
          joinExpiresAt: expiresAt,
        },
      });
      const raw = randomUUID();
      const guest = await tx.guest.create({
        data: { sessionId: session.id, tokenHash: hash(raw), expiresAt },
      });
      assert.equal(
        (await resolveGuest(tx, raw, new Date(expiresAt.getTime() - 1)))?.id,
        guest.id,
      );
      assert.equal(await resolveGuest(tx, raw, expiresAt), null);
      assert.equal(
        await resolveGuest(tx, raw, new Date(expiresAt.getTime() + 1)),
        null,
      );
      assert.equal(await resolveGuest(tx, undefined, expiresAt), null);
      assert.equal(await resolveGuest(tx, "wrong", expiresAt), null);
      await tx.guest.delete({ where: { id: guest.id } });
      await tx.diningSession.delete({ where: { id: session.id } });
      await tx.diningTable.delete({ where: { id: table.id } });
      await tx.outlet.delete({ where: { id: outlet.id } });
      await tx.organization.delete({ where: { id: organization.id } });
    });
  } finally {
    await db.$disconnect();
  }
});
