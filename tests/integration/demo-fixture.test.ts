import assert from "node:assert/strict";
import test from "node:test";
import { Database } from "../../apps/api/src/core/database";
import { seedDemoData } from "../../apps/api/prisma/demo-data";
import { testDatabaseUrl } from "../support/database";

test("dummy outlet contains operational scenarios and reruns preserve records", async () => {
  const db = new Database({ datasources: { db: { url: testDatabaseUrl() } } });
  try {
    const first = await seedDemoData(db, "DineFlow-test-fixtures-2026!");
    assert.deepEqual([first.menu, first.categories, first.tables, first.orders, first.bills, first.payments], [9, 3, 5, 10, 4, 2]);
    const before = await db.user.findMany({ where: { outletId: first.outletId }, orderBy: { id: "asc" } });
    const again = await seedDemoData(db, "Different-password-do-not-reset!");
    assert.equal(again.created, false);
    assert.equal(again.orders, first.orders);
    assert.deepEqual(await db.user.findMany({ where: { outletId: first.outletId }, orderBy: { id: "asc" } }), before);
    const orders = await db.order.findMany({ where: { outletId: first.outletId } });
    assert.deepEqual(new Set(orders.map(order => order.status)), new Set(["PENDING", "ACCEPTED", "PREPARING", "READY", "SERVED", "REJECTED", "CANCELLED"]));
    const bills = await db.bill.findMany({ where: { outletId: first.outletId }, include: { payment: true, session: true } });
    assert.deepEqual(new Set(bills.map(bill => bill.status)), new Set(["PAID", "ISSUED", "VOID"]));
    assert.deepEqual(new Set(bills.flatMap(bill => bill.payment ? [bill.payment.method] : [])), new Set(["CASH", "QRIS_MANUAL"]));
    assert.ok(bills.some(bill => bill.status === "PAID" && bill.session.tableId === null && bill.session.status === "CLOSED"));
  } finally {
    await db.$disconnect();
  }
});
