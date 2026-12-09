import { Injectable } from "@nestjs/common";
import { refundSchema, z } from "@dineflow/contracts";
import type { Prisma } from "../generated/prisma/client";
import { randomUUID } from "node:crypto";
import type { Identity } from "../auth/auth";
import {
  accountFilter,
  assertAccounts,
  currentAccess,
} from "../auth/access-policy";
import { Commands, audit, ensure, event } from "../core/commands";
import { Database } from "../core/database";
import { FinanceService } from "./finance.service";
import { safeMoney } from "./posting";
@Injectable()
export class RefundsService {
  constructor(
    private readonly db: Database,
    private readonly commands: Commands,
    private readonly finance: FinanceService,
  ) {}
  async authorize(
    tx: Prisma.TransactionClient,
    user: Identity,
    paymentId: string,
    accountId?: string,
  ) {
    const policy = await currentAccess(tx, user, "pos.refund");
    const payment = await tx.payment.findFirst({
      where: {
        id: paymentId,
        bill: { outletId: user.outletId, status: "PAID" },
        status: "SUCCEEDED",
      },
      include: { bill: { select: { total: true, number: true } } },
    });
    ensure(payment, "Pembayaran tidak tersedia di outlet ini");
    const original = await tx.journal.findUnique({
      where: { sourceId: paymentId },
      include: {
        entries: { include: { account: { select: { type: true } } } },
      },
    });
    ensure(
      original &&
        original.outletId === user.outletId &&
        original.source === "POS" &&
        original.classification === "SALES",
      "Pembayaran lama belum memiliki ledger; refund memerlukan rekonsiliasi terlebih dahulu",
    );
    const financial = original.entries.filter(
      (e) => e.account.type !== "COUNTERPART",
    );
    assertAccounts(policy, [
      ...financial.map((e) => e.accountId),
      ...(accountId ? [accountId] : []),
    ]);
    // Remaining refundable value and history also reveal earlier payouts.
    // Require their account scope before returning totals or replaying results.
    if (policy.accountScope === "SELECTED") {
      const prior = await tx.paymentRefund.findMany({
        where: { paymentId },
        select: {
          journal: {
            select: {
              entries: {
                where: { account: { type: { not: "COUNTERPART" } } },
                select: { accountId: true },
              },
            },
          },
        },
      });
      assertAccounts(
        policy,
        prior.flatMap((r) => r.journal.entries.map((e) => e.accountId)),
      );
    }
    ensure(
      financial.reduce((sum, e) => sum + e.amount, 0n) ===
        BigInt(payment.bill.total),
      "Ledger pembayaran belum sesuai dengan tagihan",
    );
    return { payment, policy };
  }
  details(user: Identity, paymentId: string) {
    return this.db.$transaction(
      async (tx) => {
        const { payment, policy } = await this.authorize(tx, user, paymentId);
        const refunds = await tx.paymentRefund.findMany({
          where: { paymentId },
          select: {
            id: true,
            journalId: true,
            amount: true,
            reason: true,
            reference: true,
            createdAt: true,
          },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        });
        const refunded = refunds.reduce((sum, r) => sum + r.amount, 0);
        const accounts = await tx.financialAccount.findMany({
          where: {
            outletId: user.outletId,
            active: true,
            type: { in: ["CASH", "BANK", "WALLET"] },
            ...accountFilter(policy),
          },
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        });
        const balances = await tx.ledgerEntry.groupBy({
          by: ["accountId"],
          where: {
            outletId: user.outletId,
            accountId: { in: accounts.map((a) => a.id) },
          },
          _sum: { amount: true },
        });
        return {
          id: payment.id,
          billNumber: payment.bill.number,
          paid: payment.bill.total,
          refunded,
          remaining: payment.bill.total - refunded,
          refunds,
          accounts: accounts.map((a) => ({
            ...a,
            balance: safeMoney(
              balances.find((b) => b.accountId === a.id)?._sum.amount ?? 0n,
            ),
          })),
        };
      },
      { isolationLevel: "RepeatableRead" },
    );
  }
  create(
    user: Identity,
    paymentId: string,
    input: z.infer<typeof refundSchema>,
    key?: string,
  ) {
    return this.commands.run(
      `${user.id}:${user.outletId}:refund:${paymentId}`,
      key,
      input,
      async (tx) => {
        const { payment } = await this.authorize(
          tx,
          user,
          paymentId,
          input.accountId,
        );
        const used = await tx.paymentRefund.aggregate({
          where: { paymentId },
          _sum: { amount: true },
        });
        ensure(
          input.amount <= payment.bill.total - (used._sum.amount ?? 0),
          "Nominal melebihi sisa pembayaran yang dapat direfund",
        );
        ensure(
          await tx.financialAccount.findFirst({
            where: {
              id: input.accountId,
              outletId: user.outletId,
              active: true,
              type: { in: ["CASH", "BANK", "WALLET"] },
            },
          }),
          "Pilih kas, bank, atau dompet aktif untuk pengembalian dana",
        );
        const refundId = randomUUID();
        const counterpart = await this.finance.systemAccount(
          tx,
          user.outletId,
          "Penampung jurnal internal",
          "COUNTERPART",
          "COUNTERPART",
        );
        const journal = await this.finance.write(
          tx,
          user,
          {
            classification: "REFUND",
            description: input.reason,
            reference: input.reference,
            effectiveAt: new Date(),
            source: "POS_REFUND",
            sourceId: `refund:${refundId}`,
          },
          [
            { accountId: input.accountId, amount: -input.amount },
            { accountId: counterpart.id, amount: input.amount },
          ],
        );
        const result = await tx.paymentRefund.create({
          data: {
            id: refundId,
            paymentId,
            journalId: journal.id,
            organizationId: journal.organizationId,
            outletId: user.outletId,
            amount: input.amount,
            reason: input.reason,
            reference: input.reference,
            createdBy: user.id,
            createdAt: journal.effectiveAt,
          },
        });
        await audit(
          tx,
          user.outletId,
          user.id,
          "payment.refund",
          result.id,
          JSON.stringify({
            paymentId,
            amount: input.amount,
            accountId: input.accountId,
            reason: input.reason,
          }),
        );
        await event(tx, user.outletId, "finance.refund.updated", journal.id);
        return {
          id: result.id,
          journalId: result.journalId,
          amount: result.amount,
          reason: result.reason,
          reference: result.reference,
          createdAt: result.createdAt,
        };
      },
      (tx) => this.authorize(tx, user, paymentId, input.accountId),
    );
  }
}
