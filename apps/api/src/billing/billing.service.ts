import { currentAccess, assertAccounts } from "../auth/access-policy";
import { FinanceService } from "../finance/finance.service";
import { jsonSnapshot } from "../core/snapshot";
import {
  isNonVoidBill,
  buildReceiptIdentity,
  isVoidedOrder,
  paginationLimits,
  paymentSchema,
  totals,
} from "@dineflow/contracts";
import { Injectable } from "@nestjs/common";
import { Prisma } from "../generated/prisma/client";
import { z } from "zod";
import { Identity } from "../auth/auth";
import { Commands, audit, ensure, event, number } from "../core/commands";
import { Database } from "../core/database";
@Injectable()
export class BillingService {
  constructor(
    private readonly db: Database,
    private readonly commands: Commands,
    private readonly finance: FinanceService,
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
            outlet: { include: { organization: true } },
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
              ...buildReceiptIdentity(
                session.outlet,
                session.outlet.organization,
                session.table?.label ?? null,
              ),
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
    return this.commands.run(
      `${user.id}:pay:${id}`,
      key,
      input,
      async (tx) => {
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
        await this.finance.payment(tx, user, payment, bill.total);
        await tx.bill.update({ where: { id }, data: { status: "PAID" } });
        await audit(
          tx,
          user.outletId,
          user.id,
          "payment.succeeded",
          payment.id,
        );
        await event(tx, user.outletId, "payment.succeeded", id);
        return payment;
      },
      async (tx) => {
        const policy = await currentAccess(tx, user, "pos.pay");
        const paid = await tx.payment.findFirst({
          where: { billId: id, bill: { outletId: user.outletId } },
        });
        if (paid) {
          const journal = await tx.journal.findUnique({
            where: { sourceId: paid.id },
            include: { entries: { include: { account: true } } },
          });
          if (journal)
            assertAccounts(
              policy,
              journal.entries
                .filter((e) => e.account.type !== "COUNTERPART")
                .map((e) => e.accountId),
            );
          else
            ensure(
              policy.accountScope === "ALL",
              "Pembayaran lama tidak tersedia dalam cakupan akun",
            );
        } else await this.finance.paymentTarget(tx, user, input.method);
      },
    );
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
        payment: { include: { refunds: { select: { amount: true } } } },
        session: { select: { table: { select: { label: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: paginationLimits.history,
      skip: ((query.page ?? 1) - 1) * paginationLimits.history,
    });
  }
}
