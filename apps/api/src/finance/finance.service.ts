import { Injectable } from "@nestjs/common";
import {
  businessDate,
  businessDayRange,
  type FinancialInput,
  paymentMethods,
  paymentAccountTypes,
  type PaymentMethod,
  type Permission,
  type AccessPolicy,
} from "@dineflow/contracts";
import type { Prisma } from "../generated/prisma/client";
import { Prisma as P } from "../generated/prisma/client";
import { Database } from "../core/database";
import { Commands, audit, ensure, event } from "../core/commands";
import type { Identity } from "../auth/auth";
import {
  currentAccess,
  assertAccounts,
  accountFilter,
  visibleJournal,
  fullJournal,
} from "../auth/access-policy";
import { csvRows } from "../core/csv";
import { postingLines, safeMoney } from "./posting";
@Injectable()
export class FinanceService {
  constructor(
    private readonly db: Database,
    private readonly commands: Commands,
  ) {}
  async writer(
    tx: Prisma.TransactionClient,
    user: Identity,
    source = "MANUAL",
    permission: Permission = "transaction.create",
  ) {
    return currentAccess(
      tx,
      user,
      source === "POS"
        ? "pos.pay"
        : source === "POS_REFUND"
          ? "pos.refund"
          : permission,
    );
  }
  postingPermission(classification: string): Permission {
    return classification === "TRANSFER"
      ? "transaction.transfer"
      : classification === "SETTLEMENT"
        ? "settlement.manage"
        : classification === "REVERSAL"
          ? "transaction.reverse"
          : "transaction.create";
  }
  async authorizePost(
    tx: Prisma.TransactionClient,
    user: Identity,
    input: FinancialInput,
  ) {
    const policy = await currentAccess(
      tx,
      user,
      this.postingPermission(input.classification),
    );
    assertAccounts(policy, [
      input.accountId,
      ...(input.targetAccountId ? [input.targetAccountId] : []),
    ]);
  }
  async authorizeReverse(
    tx: Prisma.TransactionClient,
    user: Identity,
    id: string,
  ) {
    const policy = await currentAccess(tx, user, "transaction.reverse");
    ensure(
      await tx.journal.findFirst({
        where: { id, outletId: user.outletId, ...fullJournal(policy) },
      }),
      "Jurnal tidak tersedia dalam cakupan akses",
    );
  }
  async scope(tx: Prisma.TransactionClient, outletId: string) {
    return tx.outlet.findUniqueOrThrow({ where: { id: outletId } });
  }
  async systemAccount(
    tx: Prisma.TransactionClient,
    outletId: string,
    name: string,
    type: string,
    systemKey: string,
  ) {
    const outlet = await this.scope(tx, outletId);
    return tx.financialAccount.upsert({
      where: { outletId_systemKey: { outletId, systemKey } },
      create: {
        outletId,
        organizationId: outlet.organizationId,
        name,
        type,
        systemKey,
      },
      update: {},
    });
  }
  account(user: Identity, input: { name: string; type: string }, key?: string) {
    return this.commands.run(
      `${user.id}:${user.outletId}:account`,
      key,
      input,
      (tx) => this.provisionAccount(tx, user, input),
      (tx) => currentAccess(tx, user, "account.create"),
    );
  }
  async provisionAccount(
    tx: Prisma.TransactionClient,
    user: Identity,
    input: { name: string; type: string },
  ) {
    await this.writer(tx, user, "MANUAL", "account.create");

    const outlet = await this.scope(tx, user.outletId);
    const account = await tx.financialAccount.create({
      data: {
        ...input,
        outletId: outlet.id,
        organizationId: outlet.organizationId,
      },
    });
    await audit(tx, outlet.id, user.id, "finance.account.create", account.id);
    await event(tx, outlet.id, "finance.account.updated", account.id);
    return account;
  }
  async editAccount(
    user: Identity,
    id: string,
    input: { name: string; type?: string },
  ) {
    return this.db.serial(async (tx) => {
      const policy = await this.writer(tx, user, "MANUAL", "account.update");
      assertAccounts(policy, [id]);
      const current = await tx.financialAccount.findFirst({
        where: { id, outletId: user.outletId, type: { not: "COUNTERPART" } },
      });
      ensure(current, "Akun tidak ditemukan");
      if (input.type && input.type !== current.type) {
        ensure(!current.systemKey, "Jenis akun sistem tidak dapat diubah");
        ensure(
          !(await tx.ledgerEntry.findFirst({ where: { accountId: id } })),
          "Jenis akun yang memiliki riwayat tidak dapat diubah",
        );
        ensure(
          !(await tx.paymentAccountMapping.findFirst({
            where: { accountId: id },
          })),
          "Lepaskan pemetaan pembayaran sebelum mengubah jenis akun",
        );
      }
      const result = await tx.financialAccount.update({
        where: { id },
        data: input,
      });
      await audit(
        tx,
        user.outletId,
        user.id,
        "finance.account.update",
        id,
        JSON.stringify({
          before: { name: current.name, type: current.type },
          after: input,
        }),
      );
      await event(tx, user.outletId, "finance.account.updated", id);
      return result;
    });
  }
  archive(user: Identity, id: string) {
    return this.accountStatus(user, id, false);
  }
  async accountStatus(user: Identity, id: string, active: boolean) {
    return this.db.serial(async (tx) => {
      const policy = await this.writer(tx, user, "MANUAL", "account.update");
      assertAccounts(policy, [id]);
      const account = await tx.financialAccount.findFirst({
        where: {
          id,
          outletId: user.outletId,
          systemKey: null,
          type: { not: "COUNTERPART" },
        },
      });
      ensure(account, "Akun tidak ditemukan atau akun sistem");
      if (!active) {
        const sum = await tx.ledgerEntry.aggregate({
          where: { accountId: id },
          _sum: { amount: true },
        });
        ensure(!sum._sum.amount, "Saldo harus nol sebelum akun diarsipkan");
        ensure(
          !(await tx.paymentAccountMapping.findFirst({
            where: { accountId: id },
          })),
          "Ganti atau reset pemetaan pembayaran sebelum mengarsipkan akun",
        );
      }
      const result = await tx.financialAccount.update({
        where: { id },
        data: { active },
      });
      await audit(
        tx,
        user.outletId,
        user.id,
        active ? "finance.account.restore" : "finance.account.archive",
        id,
      );
      await event(tx, user.outletId, "finance.account.updated", id);
      return result;
    });
  }
  async categories(user: Identity, includeArchived = false) {
    await currentAccess(this.db, user, "finance.read");
    return this.db.financeCategory.findMany({
      where: {
        outletId: user.outletId,
        ...(includeArchived ? {} : { active: true }),
      },
      orderBy: { name: "asc" },
    });
  }
  async editCategory(
    user: Identity,
    id: string,
    input: { name?: string; active?: boolean },
  ) {
    return this.db.serial(async (tx) => {
      await this.writer(tx, user, "MANUAL", "category.manage");
      const current = await tx.financeCategory.findFirst({
        where: { id, outletId: user.outletId },
      });
      ensure(current, "Kategori tidak ditemukan");
      const result = await tx.financeCategory.update({
        where: { id },
        data: input,
      });
      await audit(
        tx,
        user.outletId,
        user.id,
        "finance.category.update",
        id,
        JSON.stringify({
          before: { name: current.name, active: current.active },
          after: input,
        }),
      );
      await event(tx, user.outletId, "finance.category.updated", id);
      return result;
    });
  }
  defaultPaymentAccount(method: PaymentMethod) {
    const clearing = method !== "CASH";
    return {
      name: clearing ? "QRIS / dana tertunda" : "Kas kasir",
      type: clearing ? "CLEARING" : "CASH",
      systemKey: clearing ? "POS_CLEARING" : "POS_CASH",
    };
  }
  async paymentAccounts(user: Identity) {
    await currentAccess(this.db, user, "payment.mapping.manage");
    const outlet = await this.db.outlet.findUniqueOrThrow({
      where: { id: user.outletId },
    });
    const [mappings, defaults] = await Promise.all([
      this.db.paymentAccountMapping.findMany({
        where: { outletId: user.outletId },
        include: { account: true },
      }),
      this.db.financialAccount.findMany({
        where: {
          outletId: user.outletId,
          systemKey: { in: ["POS_CASH", "POS_CLEARING"] },
        },
      }),
    ]);
    return paymentMethods.map((method) => {
      const mapping = mappings.find((m) => m.method === method);
      const fallback = this.defaultPaymentAccount(method);
      const effective =
        mapping?.account ??
        defaults.find((a) => a.systemKey === fallback.systemKey);
      return {
        method,
        accountId: mapping?.accountId ?? null,
        effectiveAccountId: effective?.id ?? null,
        accountName: effective?.name ?? fallback.name,
        enabled: outlet.paymentMethods.includes(method),
      };
    });
  }
  savePaymentAccount(
    user: Identity,
    input: { method: PaymentMethod; accountId: string | null },
    key?: string,
  ) {
    return this.commands.run(
      `${user.id}:${user.outletId}:payment-account`,
      key,
      input,
      async (tx) => {
        await this.writer(tx, user, "MANUAL", "payment.mapping.manage");
        const outlet = await this.scope(tx, user.outletId);
        const current = await tx.paymentAccountMapping.findUnique({
          where: {
            outletId_method: { outletId: user.outletId, method: input.method },
          },
        });
        if (input.accountId) {
          const account = await tx.financialAccount.findFirst({
            where: {
              id: input.accountId,
              outletId: user.outletId,
              active: true,
              type: { in: [...paymentAccountTypes(input.method)] },
            },
          });
          ensure(
            account,
            "Pilih akun aktif di outlet ini dengan jenis yang sesuai metode pembayaran",
          );
          await tx.paymentAccountMapping.upsert({
            where: {
              outletId_method: { outletId: outlet.id, method: input.method },
            },
            create: {
              organizationId: outlet.organizationId,
              outletId: outlet.id,
              method: input.method,
              accountId: account.id,
            },
            update: { accountId: account.id },
          });
        } else
          await tx.paymentAccountMapping.deleteMany({
            where: { outletId: outlet.id, method: input.method },
          });
        await audit(
          tx,
          outlet.id,
          user.id,
          "finance.payment-account.update",
          outlet.id,
          JSON.stringify({
            method: input.method,
            before: current?.accountId ?? null,
            after: input.accountId,
          }),
        );
        await event(
          tx,
          outlet.id,
          "finance.payment-account.updated",
          outlet.id,
        );
        return { ok: true };
      },
      (tx) => currentAccess(tx, user, "payment.mapping.manage"),
    );
  }
  category(user: Identity, name: string, key?: string) {
    return this.commands.run(
      `${user.id}:${user.outletId}:category`,
      key,
      { name },
      async (tx) => {
        const outlet = await this.scope(tx, user.outletId);
        await this.writer(tx, user, "MANUAL", "category.manage");
        const result = await tx.financeCategory.create({
          data: {
            name,
            outletId: outlet.id,
            organizationId: outlet.organizationId,
          },
        });
        await audit(
          tx,
          outlet.id,
          user.id,
          "finance.category.create",
          result.id,
        );
        await event(tx, outlet.id, "finance.category.updated", result.id);
        return result;
      },
      (tx) => currentAccess(tx, user, "category.manage"),
    );
  }
  async post(
    tx: Prisma.TransactionClient,
    user: Identity,
    input: FinancialInput,
    source = "MANUAL",
    sourceId?: string,
  ) {
    if (source !== "POS") await this.authorizePost(tx, user, input);
    const outlet = await this.scope(tx, user.outletId);
    const account = await tx.financialAccount.findFirst({
      where: {
        id: input.accountId,
        outletId: outlet.id,
        active: true,
        type: { not: "COUNTERPART" },
      },
    });
    ensure(account, "Akun tidak tersedia di outlet ini");
    if (input.targetAccountId) {
      const target = await tx.financialAccount.findFirst({
        where: {
          id: input.targetAccountId,
          outletId: outlet.id,
          active: true,
          type: { not: "COUNTERPART" },
        },
      });
      ensure(target, "Akun tujuan tidak tersedia di outlet ini");
      if (input.classification === "SETTLEMENT")
        ensure(
          account.type === "CLEARING" && target.type !== "CLEARING",
          "Pencairan harus dari dana tertunda ke akun tersedia",
        );
    }
    if (input.categoryId)
      ensure(
        await tx.financeCategory.findFirst({
          where: { id: input.categoryId, outletId: outlet.id, active: true },
        }),
        "Kategori tidak tersedia di outlet ini",
      );
    if (input.classification === "OPENING")
      ensure(
        !(await tx.ledgerEntry.findFirst({ where: { accountId: account.id } })),
        "Saldo awal hanya untuk akun tanpa transaksi",
      );
    const counterpart = await this.systemAccount(
      tx,
      outlet.id,
      "Penampung jurnal internal",
      "COUNTERPART",
      "COUNTERPART",
    );
    return this.write(
      tx,
      user,
      {
        classification: input.classification,
        description: input.description,
        reference: input.reference,
        effectiveAt: new Date(input.effectiveAt),
        source,
        sourceId,
        categoryId: input.categoryId,
      },
      postingLines(input, counterpart.id),
    );
  }
  async write(
    tx: Prisma.TransactionClient,
    user: Identity,
    data: {
      classification: string;
      description: string;
      reference?: string;
      effectiveAt: Date;
      source: string;
      sourceId?: string;
      categoryId?: string;
      reversalOfId?: string;
    },
    lines: { accountId: string; amount: number }[],
  ) {
    const policy = await this.writer(
      tx,
      user,
      data.source,
      this.postingPermission(data.classification),
    );
    ensure(
      lines.length >= 2 &&
        lines.reduce((s, l) => s + BigInt(l.amount), 0n) === 0n,
      "Jurnal tidak seimbang",
    );
    const outlet = await this.scope(tx, user.outletId);
    for (const line of lines) {
      const account = await tx.financialAccount.findFirst({
        where: { id: line.accountId, outletId: outlet.id },
      });
      ensure(account, "Akun jurnal tidak valid");
      if (account.type !== "COUNTERPART") assertAccounts(policy, [account.id]);
      ensure(
        account.active || account.type === "COUNTERPART",
        "Aktifkan kembali akun sebelum membukukan koreksi",
      );
      ensure(
        Number.isSafeInteger(line.amount) &&
          line.amount !== 0 &&
          Math.abs(line.amount) <= 2_000_000_000,
        "Nominal tidak valid",
      );
      if (line.amount < 0 && account.type !== "COUNTERPART") {
        const balance = await tx.ledgerEntry.aggregate({
          where: { accountId: account.id },
          _sum: { amount: true },
        });
        ensure(
          (balance._sum.amount ?? 0n) + BigInt(line.amount) >= 0n,
          "Saldo akun tidak cukup. Saldo negatif tidak diizinkan",
        );
        const future = await tx.ledgerEntry.findFirst({
          where: {
            accountId: account.id,
            journal: { effectiveAt: { gt: data.effectiveAt } },
          },
        });
        ensure(
          !future,
          "Pengeluaran mundur sebelum transaksi yang sudah ada ditolak; gunakan tanggal terbaru",
        );
      }
    }
    ensure(
      data.effectiveAt <= new Date(),
      "Transaksi bertanggal masa depan belum didukung",
    );
    const journal = await tx.journal.create({
      data: {
        ...data,
        organizationId: outlet.organizationId,
        outletId: outlet.id,
        createdBy: user.id,
      },
    });
    await tx.ledgerEntry.createMany({
      data: lines.map((l) => ({
        ...l,
        journalId: journal.id,
        organizationId: outlet.organizationId,
        outletId: outlet.id,
        amount: BigInt(l.amount),
      })),
    });
    await audit(
      tx,
      outlet.id,
      user.id,
      "finance.post",
      journal.id,
      data.description,
    );
    await event(tx, outlet.id, "finance.updated", journal.id);
    return journal;
  }
  transaction(user: Identity, input: FinancialInput, key?: string) {
    return this.commands.run(
      `${user.id}:${user.outletId}:transaction`,
      key,
      input,
      (tx) => this.post(tx, user, input),
      (tx) => this.authorizePost(tx, user, input),
    );
  }
  reverse(user: Identity, id: string, reason: string, key?: string) {
    return this.commands.run(
      `${user.id}:${user.outletId}:reverse:${id}`,
      key,
      { reason },
      async (tx) => {
        const original = await tx.journal.findFirst({
          where: { id, outletId: user.outletId },
          include: { entries: true, reversals: true },
        });
        ensure(
          original && !original.reversalOfId && !original.reversals.length,
          "Jurnal tidak dapat dibalik lagi",
        );
        ensure(
          original.source === "MANUAL",
          "Pembayaran POS harus dikoreksi melalui alur refund; pembalikan manual ditolak",
        );
        return this.write(
          tx,
          user,
          {
            classification: "REVERSAL",
            description: reason,
            effectiveAt: new Date(),
            source: "MANUAL",
            reversalOfId: original.id,
          },
          original.entries.map((l) => ({
            accountId: l.accountId,
            amount: safeMoney(-l.amount),
          })),
        );
      },
      (tx) => this.authorizeReverse(tx, user, id),
    );
  }
  async payment(
    tx: Prisma.TransactionClient,
    user: Identity,
    payment: { id: string; method: string; createdAt: Date },
    total: number,
  ) {
    const account = await this.paymentTarget(tx, user, payment.method);
    if (!total) return;
    await this.post(
      tx,
      user,
      {
        classification: "SALES",
        accountId: account.id,
        amount: total,
        fee: 0,
        effectiveAt: payment.createdAt.toISOString(),
        description: "Penerimaan pembayaran POS",
        reference: payment.id,
      },
      "POS",
      payment.id,
    );
  }
  async paymentTarget(
    tx: Prisma.TransactionClient,
    user: Identity,
    paymentMethod: string,
  ) {
    const policy = await currentAccess(tx, user, "pos.pay");
    const method = paymentMethods.find((method) => method === paymentMethod);
    ensure(method, "Metode pembayaran tidak dikenal");
    const mapping = await tx.paymentAccountMapping.findUnique({
      where: { outletId_method: { outletId: user.outletId, method } },
      include: { account: true },
    });
    const fallback = this.defaultPaymentAccount(method);
    const existing =
      mapping?.account ??
      (await tx.financialAccount.findUnique({
        where: {
          outletId_systemKey: {
            outletId: user.outletId,
            systemKey: fallback.systemKey,
          },
        },
      }));
    if (policy.accountScope === "SELECTED") {
      ensure(existing, "Akun penerimaan belum disiapkan owner");
      assertAccounts(policy, [existing.id]);
    }
    const account =
      existing ??
      (await this.systemAccount(
        tx,
        user.outletId,
        fallback.name,
        fallback.type,
        fallback.systemKey,
      ));
    ensure(
      account.active && paymentAccountTypes(method).includes(account.type),
      "Akun penerimaan pembayaran tidak tersedia atau jenisnya tidak sesuai",
    );
    return account;
  }
  range(from: string, to: string) {
    const range = businessDayRange(from, to);
    ensure(
      Number.isFinite(range.start.getTime()) &&
        Number.isFinite(range.end.getTime()) &&
        businessDate(range.start) === from &&
        businessDate(range.end) === to &&
        from <= to &&
        range.start <= range.end &&
        range.end.getTime() - range.start.getTime() <= 366 * 86400000,
      "Pilih rentang maksimal 366 hari yang valid",
    );
    return range;
  }
  async summary(user: Identity, from: string, to: string) {
    return this.db.$transaction((tx) => this.summaryIn(tx, user, from, to), {
      isolationLevel: "RepeatableRead",
    });
  }
  async summaryIn(
    tx: Prisma.TransactionClient,
    user: Identity,
    from: string,
    to: string,
  ) {
    const { start, end } = this.range(from, to);
    const policy = await currentAccess(tx, user, "finance.read");
    const scopedAccount = accountFilter(policy);
    const accountIds = policy.accountIds.map((id) => P.sql`${id}::uuid`);
    const allowed =
      policy.accountScope === "ALL"
        ? P.sql`TRUE`
        : policy.accountIds.length
          ? P.sql`e."accountId" IN (${P.join(accountIds)})`
          : P.sql`FALSE`;
    const complete =
      policy.accountScope === "ALL"
        ? P.sql`TRUE`
        : policy.accountIds.length
          ? P.sql`NOT EXISTS (SELECT 1 FROM "LedgerEntry" hidden JOIN "FinancialAccount" ha ON ha.id=hidden."accountId" WHERE hidden."journalId"=j.id AND ha.type<>'COUNTERPART' AND hidden."accountId" NOT IN (${P.join(accountIds)}))`
          : P.sql`FALSE`;
    const accounts = await tx.financialAccount.findMany({
      where: {
        outletId: user.outletId,
        type: { not: "COUNTERPART" },
        ...scopedAccount,
      },
      include: {
        _count: { select: { entries: true, paymentMappings: true } },
      },
      orderBy: { name: "asc" },
    });
    const balances = await tx.ledgerEntry.groupBy({
      by: ["accountId"],
      where: {
        outletId: user.outletId,
        account: scopedAccount,
        journal: { effectiveAt: { lte: end } },
      },
      _sum: { amount: true },
    });
    const opening = await tx.ledgerEntry.aggregate({
      where: {
        outletId: user.outletId,
        account: { type: { not: "COUNTERPART" }, ...scopedAccount },
        journal: { effectiveAt: { lt: start } },
      },
      _sum: { amount: true },
    });
    const openingInPeriod = await tx.ledgerEntry.aggregate({
      where: {
        outletId: user.outletId,
        account: { type: { not: "COUNTERPART" }, ...scopedAccount },
        journal: {
          effectiveAt: { gte: start, lte: end },
          OR: [
            { classification: "OPENING" },
            { reversalOf: { classification: "OPENING" } },
          ],
        },
      },
      _sum: { amount: true },
    });
    const totals = await tx.$queryRaw<
      { date: string; inflow: bigint; outflow: bigint; sales: bigint }[]
    >`
    SELECT to_char(j."effectiveAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Jakarta','YYYY-MM-DD') AS date,
     COALESCE(SUM(CASE WHEN e.amount>0 THEN e.amount ELSE 0 END),0)::bigint AS inflow,
     COALESCE(SUM(CASE WHEN e.amount<0 THEN -e.amount ELSE 0 END),0)::bigint AS outflow,
     COALESCE(SUM(CASE WHEN COALESCE(o.classification,j.classification) IN ('SALES','REFUND') THEN e.amount ELSE 0 END),0)::bigint AS sales
    FROM "LedgerEntry" e JOIN "Journal" j ON j.id=e."journalId"
    JOIN "FinancialAccount" a ON a.id=e."accountId" LEFT JOIN "Journal" o ON o.id=j."reversalOfId"
    WHERE e."outletId"=${user.outletId}::uuid AND a.type<>'COUNTERPART' AND ${allowed}
      AND j."effectiveAt">=${start} AND j."effectiveAt"<=${end}
      AND COALESCE(o.classification,j.classification) NOT IN ('OPENING','TRANSFER','SETTLEMENT')
    GROUP BY date ORDER BY date`;
    // Settlement fees are external outflows, gross clearing/bank movements are not.
    const fees = await tx.$queryRaw<
      { date: string; amount: bigint }[]
    >`SELECT to_char(j."effectiveAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Jakarta','YYYY-MM-DD') AS date, COALESCE(SUM(e.amount),0)::bigint AS amount FROM "LedgerEntry" e JOIN "Journal" j ON j.id=e."journalId" JOIN "FinancialAccount" a ON a.id=e."accountId" LEFT JOIN "Journal" o ON o.id=j."reversalOfId" WHERE e."outletId"=${user.outletId}::uuid AND a.type='COUNTERPART' AND ${complete} AND COALESCE(o.classification,j.classification)='SETTLEMENT' AND j."effectiveAt">=${start} AND j."effectiveAt"<=${end} GROUP BY date`;
    const movements = await tx.$queryRaw<{ amount: bigint }[]>`
          SELECT COALESCE(SUM(e.amount),0)::bigint AS amount FROM "LedgerEntry" e
          JOIN "Journal" j ON j.id=e."journalId" JOIN "FinancialAccount" a ON a.id=e."accountId"
          LEFT JOIN "Journal" o ON o.id=j."reversalOfId"
          WHERE e."outletId"=${user.outletId}::uuid AND a.type<>'COUNTERPART' AND ${allowed}
          AND COALESCE(o.classification,j.classification) IN ('TRANSFER','SETTLEMENT')
          AND j."effectiveAt">=${start} AND j."effectiveAt"<=${end}`;
    const scopeMovements = safeMoney(
      (movements[0]?.amount ?? 0n) +
        fees.reduce((sum, f) => sum + f.amount, 0n),
    );
    const totalsByDate = new Map(totals.map((day) => [day.date, day]));
    for (const fee of fees) {
      let day = totalsByDate.get(fee.date);
      if (!day) {
        day = { date: fee.date, inflow: 0n, outflow: 0n, sales: 0n };
        totals.push(day);
      }
      if (fee.amount >= 0n) day.outflow += fee.amount;
      else day.inflow -= fee.amount;
    }
    totals.sort((a, b) => a.date.localeCompare(b.date));
    const balancesByAccount = new Map(balances.map((balance) => [
      balance.accountId,
      balance._sum.amount,
    ]));
    const result = accounts.map((a) => ({
      ...a,
      hasEntries: a._count.entries > 0,
      hasMappings: a._count.paymentMappings > 0,
      balance: safeMoney(
        balancesByAccount.get(a.id) ?? 0n,
      ),
    }));
    const inflow = safeMoney(totals.reduce((s, t) => s + t.inflow, 0n));
    const outflow = safeMoney(totals.reduce((s, t) => s + t.outflow, 0n));
    return {
      accounts: result,
      available: safeMoney(
        result
          .filter((a) => a.type !== "CLEARING")
          .reduce((s, a) => s + BigInt(a.balance), 0n),
      ),
      pending: safeMoney(
        result
          .filter((a) => a.type === "CLEARING")
          .reduce((s, a) => s + BigInt(a.balance), 0n),
      ),
      opening: safeMoney(opening._sum.amount ?? 0n),
      openingPosted: safeMoney(openingInPeriod._sum.amount ?? 0n),
      scopeMovements,
      closing: safeMoney(result.reduce((s, a) => s + BigInt(a.balance), 0n)),
      inflow,
      outflow,
      net: inflow - outflow,
      sales: safeMoney(totals.reduce((s, t) => s + t.sales, 0n)),
      trend: totals.map((t) => ({
        date: t.date,
        inflow: safeMoney(t.inflow),
        outflow: safeMoney(t.outflow),
      })),
    };
  }
  async export(user: Identity, from: string, to: string) {
    const { start, end } = this.range(from, to);
    return this.db.$transaction(
      async (tx) => {
        const policy = await currentAccess(tx, user, "report.export");
        const where = {
          outletId: user.outletId,
          effectiveAt: { gte: start, lte: end },
          ...visibleJournal(policy),
        };
        const limit = 10000;
        const batchSize = 500;
        const chunks = [csvRows([
          [
            "Tanggal UTC",
            "ID jurnal",
            "Klasifikasi",
            "Keterangan",
            "Referensi",
            "Sumber",
            "Akun",
            "Perubahan IDR",
          ],
        ])];
        let count = 0;
        let cursor: string | undefined;
        for (;;) {
          const take = Math.min(batchSize, limit - count + 1);
          const rows = await tx.journal.findMany({
            where,
            include: {
              entries: {
                where: { account: { type: { not: "COUNTERPART" } } },
                include: {
                  account: { select: { id: true, name: true, type: true } },
                },
              },
            },
            orderBy: [{ effectiveAt: "asc" }, { id: "asc" }],
            ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            take,
          });
          count += rows.length;
          ensure(count <= limit, "Ekspor dibatasi 10.000 jurnal. Persempit rentang tanggal");
          const lines = rows.flatMap((raw) => {
            const j = this.present(raw, policy);
            return j.entries.map((e) => [
              j.effectiveAt.toISOString(),
              j.id,
              j.classification,
              j.description,
              j.reference,
              j.source,
              e.account.name,
              e.amount,
            ]);
          });
          if (lines.length) chunks.push(csvRows(lines));
          if (rows.length < take) break;
          cursor = rows[rows.length - 1].id;
        }
        return {
          csv: chunks.join("\r\n"),
          count,
        };
      },
      { isolationLevel: "RepeatableRead" },
    );
  }
  async history(
    user: Identity,
    query: { from: string; to: string; page: number; search?: string },
  ) {
    const { start, end } = this.range(query.from, query.to);
    return this.db.$transaction(
      async (tx) => {
        const policy = await currentAccess(tx, user, "finance.read");
        const rows = await tx.journal.findMany({
          where: {
            outletId: user.outletId,
            effectiveAt: { gte: start, lte: end },
            ...visibleJournal(policy),
            ...(query.search
              ? {
                  AND: [fullJournal(policy)],
                  description: {
                    contains: query.search,
                    mode: P.QueryMode.insensitive,
                  },
                }
              : {}),
          },
          include: {
            category: { select: { name: true } },
            reversals: { select: { id: true } },
            entries: {
              include: {
                account: { select: { id: true, name: true, type: true } },
              },
            },
          },
          orderBy: [{ effectiveAt: "desc" }, { id: "desc" }],
          skip: (query.page - 1) * 50,
          take: 51,
        });
        return {
          hasMore: rows.length > 50,
          items: rows.slice(0, 50).map((j) => this.present(j, policy)),
        };
      },
      { isolationLevel: "RepeatableRead" },
    );
  }
  present(
    j: {
      id: string;
      classification: string;
      description: string;
      reference: string;
      effectiveAt: Date;
      source: string;
      sourceId?: string | null;
      reversalOfId?: string | null;
      reversals?: { id: string }[];
      category?: { name: string } | null;
      entries: {
        amount: bigint;
        account: { id: string; name: string; type: string };
      }[];
    },
    policy: AccessPolicy,
  ) {
    const financial = j.entries.filter((e) => e.account.type !== "COUNTERPART");
    const full =
      policy.accountScope === "ALL" ||
      financial.every((e) => policy.accountIds.includes(e.account.id));
    return {
      id: j.id,
      classification: j.classification,
      effectiveAt: j.effectiveAt,
      description: full
        ? j.description
        : "Perpindahan dana di luar cakupan akun",
      reference: full ? j.reference : "",
      source: full ? j.source : "INTERNAL",
      complete: full,
      ...(full &&
      j.source === "POS" &&
      j.sourceId &&
      policy.permissions.includes("pos.refund")
        ? { paymentId: j.sourceId }
        : {}),
      reversalOfId: full ? (j.reversalOfId ?? null) : null,
      reversals: full ? (j.reversals ?? []) : [],
      category: full ? (j.category ?? null) : null,
      entries: financial
        .filter(
          (e) =>
            policy.accountScope === "ALL" ||
            policy.accountIds.includes(e.account.id),
        )
        .map((e) => ({ account: e.account, amount: safeMoney(e.amount) })),
    };
  }
}
