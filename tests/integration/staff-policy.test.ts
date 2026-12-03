import { testDatabaseUrl } from "../support/database";
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Database } from "../../apps/api/src/core/database";
import { ensureOwnerRemains } from "../../apps/api/src/admin/staff-policy";

test("concurrent owner removal cannot leave an outlet without an active owner", async () => {
  const url = testDatabaseUrl();
  const db = new Database({ datasources: { db: { url } } });
  try {
    const organization = await db.organization.create({
      data: { name: "Owner policy test" },
    });
    const outlet = await db.outlet.create({
      data: {
        organizationId: organization.id,
        name: "Owner test",
        slug: `owner-${randomUUID()}`,
      },
    });
    const owners = await Promise.all(
      [1, 2].map(() =>
        db.user.create({
          data: {
            outletId: outlet.id,
            name: "Test Owner",
            email: `${randomUUID()}@test.local`,
            role: "OWNER",
            passwordHash: "not-a-login-fixture",
          },
        }),
      ),
    );
    const results = await Promise.allSettled(
      owners.map((owner) =>
        db.serial(async (tx) => {
          const current = await tx.user.findUniqueOrThrow({
            where: { id: owner.id },
          });
          await ensureOwnerRemains(tx, current, { active: false });
          return tx.user.update({
            where: { id: owner.id },
            data: { active: false },
          });
        }),
      ),
    );
    assert.equal(
      results.filter((result) => result.status === "fulfilled").length,
      1,
    );
    assert.equal(
      await db.user.count({
        where: { outletId: outlet.id, role: "OWNER", active: true },
      }),
      1,
    );
    const active = await db.user.findFirstOrThrow({
      where: { outletId: outlet.id, active: true },
    });
    await assert.rejects(
      db.serial(async (tx) => {
        await ensureOwnerRemains(tx, active, { role: "CASHIER" });
        await tx.user.update({
          where: { id: active.id },
          data: { role: "CASHIER" },
        });
      }),
      /Owner terakhir/,
    );
  } finally {
    await db.$disconnect();
  }
});
