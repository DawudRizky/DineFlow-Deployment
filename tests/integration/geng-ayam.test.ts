import test from "node:test";
import assert from "node:assert/strict";
import { Database } from "../../apps/api/src/core/database";
import { Commands } from "../../apps/api/src/core/commands";
import { FinanceService } from "../../apps/api/src/finance/finance.service";
import { ReportsService } from "../../apps/api/src/finance/reports.service";
import { seedGengAyam } from "../../apps/api/prisma/geng-ayam-data";
import { gengAyamDemo } from "../../apps/api/prisma/geng-ayam-config";
import { businessDate, type StaffIdentity } from "../../packages/contracts/src";
import { testDatabaseUrl } from "../support/database";
test("Geng Ayam seed creates isolated staff, balanced cashflow, refund and private evidence and preserves reruns", async () => {
  const db = new Database({ datasources: { db: { url: testDatabaseUrl() } } });
  try {
    const result = await seedGengAyam(
      db,
      "GengAyam-integration-fixtures-2026!",
    );
    const [main, branch] = result.outlets;
    assert.equal(result.users, 7);
    assert.equal(result.journals, 13); // Nine main-outlet journals plus four branch journals.
    assert.equal(result.refunds, 1);
    assert.equal(result.attachments, 1);
    assert.equal(
      await db.menuItem.count({
        where: { outletId: { in: [main.id, branch.id] } },
      }),
      12,
    );
    assert.equal(
      await db.membership.count({
        where: { outletId: { in: [main.id, branch.id] } },
      }),
      11,
    );
    const user = await db.user.findUniqueOrThrow({
      where: { email: "owner@gengayam.test" },
    });
    const owner: StaffIdentity = {
      id: user.id,
      name: user.name,
      role: "OWNER",
      outletId: main.id,
    };
    const finance = new FinanceService(db, new Commands(db));
    const a = await finance.summary(owner, businessDate(), businessDate()),
      b = await finance.summary(
        { ...owner, outletId: branch.id },
        businessDate(),
        businessDate(),
      );
    assert.equal(a.closing, 15005400);
    assert.equal(b.closing, 5080000);
    const report = await new ReportsService(db, finance).report(owner, {
      from: businessDate(),
      to: businessDate(),
      outlets: [main.id, branch.id],
    });
    assert.equal(report.totals.closing, 20085400);
    const viewer = await db.user.findUniqueOrThrow({
      where: { email: "viewer@gengayam.test" },
    });
    const restricted = await new ReportsService(db, finance).report(
      { ...owner, id: viewer.id, name: viewer.name, role: "VIEWER" },
      {
        from: businessDate(),
        to: businessDate(),
        outlets: [main.id, branch.id],
      },
    );
    assert.equal(restricted.totals.closing, 6946000);
    assert.equal(
      restricted.outlets.every(
        (o) => o.accountScope === "SELECTED" && o.accountCount === 1,
      ),
      true,
    );
    const cashier = await db.user.findUniqueOrThrow({
      where: { email: "cashier@gengayam.test" },
    });
    await assert.rejects(
      finance.summary(
        { ...owner, id: cashier.id, role: "CASHIER", outletId: branch.id },
        businessDate(),
        businessDate(),
      ),
    );
    const attachments = await db.journalAttachment.findMany({
      where: { outletId: main.id },
    });
    assert.equal(attachments[0].outletId, main.id);
    assert.equal(
      Buffer.from(attachments[0].content).subarray(1, 4).toString(),
      "PNG",
    );
    const organization = await db.organization.findUniqueOrThrow({
      where: { id: result.organizationId },
    });
    assert.ok(
      organization.logoKey?.startsWith(`geng-ayam-demo-${organization.id}-`),
    );
    assert.ok(
      await db.audit.findFirst({
        where: {
          outletId: main.id,
          action: "image.upload",
          entityId: organization.logoKey!,
        },
      }),
    );
    const beforeUsers = await db.user.findMany({
      where: { email: { in: gengAyamDemo.staff.map((s) => s.email) } },
      orderBy: { email: "asc" },
    });
    const beforeEntries = await db.ledgerEntry.count({
      where: { outletId: { in: [main.id, branch.id] } },
    });
    const again = await seedGengAyam(db, "Different-password-must-not-reset!");
    assert.equal(again.created, false);
    assert.deepEqual(
      await db.user.findMany({
        where: { email: { in: gengAyamDemo.staff.map((s) => s.email) } },
        orderBy: { email: "asc" },
      }),
      beforeUsers,
    );
    assert.equal(
      await db.ledgerEntry.count({
        where: { outletId: { in: [main.id, branch.id] } },
      }),
      beforeEntries,
    );
    assert.equal(again.journals, result.journals);
    assert.equal(again.attachments, result.attachments);
    const oldMode = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = "production";
      await assert.rejects(
        seedGengAyam(db, "Production-seed-must-be-rejected!"),
      );
    } finally {
      if (oldMode === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = oldMode;
    }
  } finally {
    await db.$disconnect();
  }
});
