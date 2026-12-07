import { FinanceService } from "../src/finance/finance.service";
import { nextFulfillment, quoteSelection, type OrderStatus, type Role } from "@dineflow/contracts";
import type { Identity } from "../src/auth/auth";
import { BillingService } from "../src/billing/billing.service";
import { menuDetails } from "../src/catalog/catalog.queries";
import { Commands } from "../src/core/commands";
import { Database } from "../src/core/database";
import { OrdersService } from "../src/orders/orders.service";
import { PrintingService } from "../src/printing/printing.service";
import { TablesService } from "../src/tables/tables.service";
import { demoMarkers, testingDemo } from "./demo-config";
import { demoMenu } from "./demo-menu";
import { requireDemoPassword } from "./demo-policy";
import { demoScenarios } from "./demo-scenarios";
import { seedDemoShop } from "./demo-shop";

export async function demoSummary(db: Database, outletId: string) {
  const [menu, categories, tables, orders, bills, payments] = await Promise.all([
    db.menuItem.count({ where: { outletId } }), db.category.count({ where: { outletId } }),
    db.diningTable.count({ where: { outletId } }), db.order.count({ where: { outletId } }),
    db.bill.count({ where: { outletId } }), db.payment.count({ where: { bill: { outletId } } }),
  ]);
  return { slug: testingDemo.slug, menu, categories, tables, orders, bills, payments };
}

/** Dedicated synthetic outlet; reruns preserve user edits and credentials. */
export async function seedDemoData(db: Database, password: string) {
  requireDemoPassword(password);
  const existing = await db.outlet.findUnique({ where: { slug: testingDemo.slug } });
  if (existing) {
    const owned = await db.audit.findFirst({ where: { outletId: existing.id, actorId: demoMarkers.actor, action: demoMarkers.catalog, entityId: testingDemo.slug } });
    if (!owned) throw new Error("Slug uji-roti already exists without a demo marker; nothing was changed.");
    const complete = await db.audit.findFirst({ where: { outletId: existing.id, action: demoMarkers.complete, actorId: demoMarkers.actor } });
    if (complete) return { created: false, outletId: existing.id, ...await demoSummary(db, existing.id) };
  }
  const { outlet } = await seedDemoShop(db, password, testingDemo);
  const identity = async (role: Role): Promise<Identity> => {
    const user = await db.user.findFirstOrThrow({ where: { outletId: outlet.id, role, active: true } });
    return { id: user.id, outletId: user.outletId, name: user.name, role };
  };
  const owner = await identity("OWNER"), cashier = await identity("CASHIER");
  const commands = new Commands(db);
  const tables = new TablesService(db, commands);
  const orders = new OrdersService(db, commands, tables);
  const billing = new BillingService(db, commands, new FinanceService(db, commands));
  const printing = new PrintingService(db);

  const examplePrint = async (type: string, id: string, status: "CONFIRMED" | "FAILED") => {
    let attempt = await db.printAttempt.findFirst({ where: { outletId: outlet.id, type, documentId: id, userId: owner.id } });
    if (!attempt) attempt = await printing.attempt(owner, type, id);
    if (attempt.status !== status) await printing.outcome(owner, attempt.id, status);
  };
  for (const scenario of demoScenarios) {
    const key = (phase: string) => `demo-v1:${scenario.key}:${phase}`;
    const table = scenario.table ? await db.diningTable.findUniqueOrThrow({ where: { outletId_label: { outletId: outlet.id, label: scenario.table } } }) : null;
    const opened = table ? await tables.open(owner, table.id, key("open")) : await tables.openTakeaway(cashier, key("open"));
    const item = await db.menuItem.findFirstOrThrow({ where: { outletId: outlet.id, name: demoMenu[scenario.item].name, archived: false }, include: menuDetails });
    const modifierOptionIds = item.groups.flatMap(group => group.options.filter(option => option.available).slice(0, group.min).map(option => option.id));
    const quote = quoteSelection(item, modifierOptionIds);
    if (!quote.ok) throw new Error(quote.message);
    const order = await orders.submit({ sessionId: opened.session.id, items: [{ menuItemId: item.id, quantity: 1, modifierOptionIds, note: `DATA UJI: ${scenario.label}`, expectedCatalogVersion: item.version, expectedUnitPriceMinor: quote.unitPrice }] }, key("order"), { user: cashier });
    let current: OrderStatus = "PENDING";
    const advance = async (target: OrderStatus) => {
      while (current !== target) {
        const next = nextFulfillment[current];
        if (!next) throw new Error(`No fulfillment step from ${current} to ${target}`);
        await orders.transition(cashier, order.id, next, key(next));
        current = next;
      }
    };
    if (scenario.target === "REJECTED" || scenario.target === "CANCELLED") {
      if (scenario.target === "CANCELLED") await advance("ACCEPTED");
      await orders.transition(owner, order.id, scenario.target, key(scenario.target), "DATA UJI: contoh penolakan/pembatalan");
      await tables.close(owner, opened.session.id, key("close"), "DATA UJI: penutupan transaksi contoh");
      continue;
    }
    await advance(scenario.quickHandover ? "ACCEPTED" : scenario.target);
    if (scenario.payment || scenario.bill) {
      const bill = await billing.issue(cashier, opened.session.id, key("bill"));
      if (scenario.bill === "VOID") await billing.void(owner, bill.id, "DATA UJI: contoh pembatalan tagihan", key("void"));
      if (scenario.payment) {
        await billing.pay(cashier, bill.id, { method: scenario.payment, verified: scenario.payment !== "CASH", ...(scenario.payment === "CASH" ? { tendered: bill.total + 5000 } : { reference: "DATA-UJI-" + scenario.key }) }, key("payment"));
        if (scenario.quickHandover) await orders.transition(cashier, order.id, "SERVED", key("SERVED"));
        if (table) await tables.close(owner, opened.session.id, key("close"));
        await examplePrint("receipt", bill.id, "CONFIRMED");
      }
    }
    if (scenario.key === "accepted" || scenario.key === "ready") {
      const ticket = await db.ticket.findUniqueOrThrow({ where: { orderId: order.id } });
      await examplePrint("kot", ticket.id, scenario.key === "ready" ? "FAILED" : "CONFIRMED");
    }
  }
  await db.audit.create({ data: { outletId: outlet.id, actorId: demoMarkers.actor, action: demoMarkers.complete, entityId: testingDemo.slug, reason: "Synthetic fixtures only; no external payment or physical printing performed." } });
  return { created: true, outletId: outlet.id, ...await demoSummary(db, outlet.id) };
}
