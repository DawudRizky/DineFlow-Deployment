import { jsonSnapshot } from "../core/snapshot";
import {
  isNonVoidBill,
  isVoidedOrder,
  paginationLimits,
  paymentSchema,
  totals,
} from "@dineflow/contracts";
import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { Identity } from "../auth/auth";
import { Commands, audit, ensure, event, number } from "../core/commands";
import { Database } from "../core/database";
@Injectable()
export class BillingService {
  constructor(
    private readonly db: Database,
    private readonly commands: Commands,
  ) {}
  issue(user: Identity, sessionId: string, key?: string) {
    return this.commands.run(
      `${user.id}:bill:${sessionId}`,
      key,
      {},
      async (tx) => {
        const session = await tx.diningSession.findFirst({
          where: { id: sessionId, outletId: user.outletId },
          include: {
            orders: { include: { lines: true } },
            bills: true,
            outlet: true,
            table: true,
          },
        });
        ensure(session && session.status === "OPEN", "Sesi tidak terbuka");
        ensure(
          !session.orders.some((o) => o.status === "PENDING"),
          "Selesaikan pesanan menunggu terlebih dahulu",
        );
        ensure(!session.bills.some(isNonVoidBill), "Tagihan aktif sudah ada");
        const orders = session.orders.filter((o) => !isVoidedOrder(o.status));
        ensure(orders.length, "Tidak ada pesanan untuk ditagih");
        const amounts = totals(
          orders.reduce((s, o) => s + o.subtotal, 0),
          session.outlet.serviceBps,
          session.outlet.taxBps,
          session.outlet.taxOnService,
        );
        const bill = await tx.bill.create({
          data: {
            sessionId,
            outletId: user.outletId,
            number: number("BILL"),
            version: session.bills.length + 1,
            ...amounts,
            lines: jsonSnapshot(orders.flatMap((o) => o.lines)),
            outletSnapshot: {
              name: session.outlet.name,
              table: session.table?.label ?? null,
              footer: session.outlet.footer,
              paperWidth: session.outlet.paperWidth,
              serviceBps: session.outlet.serviceBps,
              taxBps: session.outlet.taxBps,
              taxOnService: session.outlet.taxOnService,
            },
          },
        });
        await tx.diningSession.update({
          where: { id: sessionId },
          data: { status: "BILLING" },
        });
        await audit(tx, user.outletId, user.id, "bill.issue", bill.id);
        await event(tx, user.outletId, "bill.issued", bill.id);
        return bill;
      },
    );
  }
  void(user: Identity, id: string, reason: string, key?: string) {
    return this.commands.run(
      `${user.id}:void:${id}`,
      key,
      { reason },
      async (tx) => {
        const bill = await tx.bill.findFirst({
          where: { id, outletId: user.outletId },
          include: { payment: true },
        });
        ensure(
          bill && bill.status === "ISSUED" && !bill.payment,
          "Tagihan bukan tagihan aktif yang belum dibayar",
        );
        await tx.bill.update({
          where: { id },
          data: { status: "VOID", reason },
        });
        await tx.diningSession.update({
          where: { id: bill.sessionId },
          data: { status: "OPEN" },
        });
        await audit(tx, user.outletId, user.id, "bill.void", id, reason);
        await event(tx, user.outletId, "bill.voided", id);
        return { ok: true };
      },
    );
  }
  pay(
    user: Identity,
    id: string,
    input: z.infer<typeof paymentSchema>,
    key?: string,
  ) {
    return this.commands.run(`${user.id}:pay:${id}`, key, input, async (tx) => {
      const bill = await tx.bill.findFirst({
        where: { id, outletId: user.outletId },
        include: { payment: true, outlet: true, session: true },
      });
      ensure(
        bill &&
          bill.status === "ISSUED" &&
          !bill.payment &&
          bill.session.status === "BILLING",
        "Tagihan tidak aktif atau sudah dibayar",
      );
      ensure(
        bill.outlet.paymentMethods.includes(input.method),
        "Metode pembayaran tidak tersedia",
      );
      if (input.method === "CASH")
        ensure(
          input.tendered !== undefined && input.tendered >= bill.total,
          "Uang diterima kurang dari tagihan",
        );
      else
        ensure(
          input.verified,
          "Kasir wajib memverifikasi dana melalui aplikasi merchant/terminal",
        );
      const payment = await tx.payment.create({
        data: {
          billId: id,
          method: input.method,
          tendered: input.method === "CASH" ? input.tendered : null,
          change: input.method === "CASH" ? input.tendered! - bill.total : 0,
          reference: input.reference,
          cashierId: user.id,
          cashierName: user.name,
        },
      });
      await tx.bill.update({ where: { id }, data: { status: "PAID" } });
      await audit(tx, user.outletId, user.id, "payment.succeeded", payment.id);
      await event(tx, user.outletId, "payment.succeeded", id);
      return payment;
    });
  }
  history(outletId: string, query: { search?: string; page?: number }) {
    const search = query.search?.slice(0, 100);
    return this.db.bill.findMany({
      where: {
        outletId,
        ...(search
          ? {
              OR: [
                {
                  number: {
                    contains: search,
                    mode: Prisma.QueryMode.insensitive,
                  },
                },
                {
                  session: {
                    table: {
                      label: {
                        contains: search,
                        mode: Prisma.QueryMode.insensitive,
                      },
                    },
                  },
                },
                {
                  session: {
                    orders: {
                      some: {
                        number: {
                          contains: search,
                          mode: Prisma.QueryMode.insensitive,
                        },
                      },
                    },
                  },
                },
              ],
            }
          : {}),
      },
      include: {
        payment: true,
        session: { select: { table: { select: { label: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: paginationLimits.history,
      skip: ((query.page ?? 1) - 1) * paginationLimits.history,
    });
  }
}
