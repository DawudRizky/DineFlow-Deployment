import { ForbiddenException, Injectable } from "@nestjs/common";
import {
  effectiveAccess,
  reportMetrics,
  reportMetricLabels,
  type ConsolidatedReport,
  type ReportMetrics,
  type z,
  type consolidatedQuerySchema,
  type Role,
} from "@dineflow/contracts";
import type { Prisma } from "../generated/prisma/client";
import type { Identity } from "../auth/auth";
import { currentAccess } from "../auth/access-policy";
import { Database } from "../core/database";
import { ensure } from "../core/commands";
import { csvRows } from "../core/csv";
import { FinanceService } from "./finance.service";
import { safeMoney } from "./posting";
@Injectable()
export class ReportsService {
  constructor(
    private readonly db: Database,
    private readonly finance: FinanceService,
  ) {}
  async business(tx: Prisma.TransactionClient, user: Identity) {
    await currentAccess(tx, user, "finance.read");
    const outlet = await tx.outlet.findUniqueOrThrow({
      where: { id: user.outletId },
      select: { organization: true },
    });
    ensure(
      outlet.organization.currency === "IDR" &&
        outlet.organization.timezone === "Asia/Jakarta",
      "Laporan gabungan saat ini mendukung IDR / Asia/Jakarta",
    );
    return outlet.organization;
  }
  options(user: Identity) {
    return this.db.$transaction(
      async (tx) => {
        const business = await this.business(tx, user);
        const memberships = await tx.membership.findMany({
          where: {
            userId: user.id,
            active: true,
            outlet: { organizationId: business.id },
          },
          include: { outlet: { select: { id: true, name: true, slug: true } } },
          orderBy: [{ outlet: { name: "asc" } }, { outletId: "asc" }],
        });
        return {
          businessName: business.name,
          outlets: memberships.flatMap((m) => {
            const access = effectiveAccess(m);
            return access.permissions.includes("finance.read")
              ? [
                  {
                    id: m.outletId,
                    name: m.outlet.name,
                    slug: m.outlet.slug,
                    accountScope: access.accountScope,
                    canExport: access.permissions.includes("report.export"),
                  },
                ]
              : [];
          }),
        };
      },
      { isolationLevel: "RepeatableRead" },
    );
  }
  async build(
    tx: Prisma.TransactionClient,
    user: Identity,
    query: z.infer<typeof consolidatedQuerySchema>,
    exporting = false,
  ): Promise<ConsolidatedReport> {
    this.finance.range(query.from, query.to);
    const business = await this.business(tx, user);
    const memberships = await tx.membership.findMany({
      where: {
        userId: user.id,
        active: true,
        outletId: { in: query.outlets },
        outlet: { organizationId: business.id },
      },
      include: { outlet: { select: { id: true, name: true, slug: true } } },
      orderBy: [{ outlet: { name: "asc" } }, { outletId: "asc" }],
    });
    if (memberships.length !== query.outlets.length)
      throw new ForbiddenException(
        "Pilihan outlet tidak tersedia dalam akses bisnis ini",
      );
    const scoped = memberships.map((m) => ({
      membership: m,
      access: effectiveAccess(m),
    }));
    if (
      scoped.some(
        ({ access }) =>
          !access.permissions.includes("finance.read") ||
          (exporting && !access.permissions.includes("report.export")),
      )
    )
      throw new ForbiddenException(
        "Izin laporan atau ekspor tidak tersedia pada seluruh outlet yang dipilih",
      );
    const outlets: ConsolidatedReport["outlets"] = [];
    const days = new Map<string, { inflow: bigint; outflow: bigint }>();
    for (const { membership: m, access } of scoped) {
      const summary = await this.finance.summaryIn(
        tx,
        { ...user, outletId: m.outletId, role: m.role as Role },
        query.from,
        query.to,
      );
      const metrics = Object.fromEntries(
        reportMetrics.map((key) => [key, summary[key] ?? 0]),
      ) as ReportMetrics;
      outlets.push({
        id: m.outletId,
        name: m.outlet.name,
        slug: m.outlet.slug,
        accountScope: access.accountScope,
        canExport: access.permissions.includes("report.export"),
        accountCount: summary.accounts.length,
        metrics,
      });
      for (const day of summary.trend) {
        const current = days.get(day.date) ?? { inflow: 0n, outflow: 0n };
        current.inflow += BigInt(day.inflow);
        current.outflow += BigInt(day.outflow);
        days.set(day.date, current);
      }
    }
    const totals = Object.fromEntries(
      reportMetrics.map((key) => [
        key,
        safeMoney(outlets.reduce((sum, o) => sum + BigInt(o.metrics[key]), 0n)),
      ]),
    ) as ReportMetrics;
    return {
      businessName: business.name,
      from: query.from,
      to: query.to,
      currency: "IDR",
      timezone: "Asia/Jakarta",
      outlets,
      totals,
      trend: [...days]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, amount]) => ({
          date,
          inflow: safeMoney(amount.inflow),
          outflow: safeMoney(amount.outflow),
        })),
      canExport: outlets.every((o) => o.canExport),
    };
  }
  report(user: Identity, query: z.infer<typeof consolidatedQuerySchema>) {
    return this.db.$transaction((tx) => this.build(tx, user, query), {
      isolationLevel: "RepeatableRead",
      maxWait: 10000,
      timeout: 20000,
    });
  }
  export(user: Identity, query: z.infer<typeof consolidatedQuerySchema>) {
    return this.db.$transaction(
      async (tx) => {
        const report = await this.build(tx, user, query, true);
        const rows: unknown[][] = [
          ["Bisnis", report.businessName],
          ["Dari (WIB)", report.from],
          ["Sampai (WIB)", report.to],
          ["Mata uang", report.currency],
          ["Cakupan", "Outlet dan akun yang dipilih serta diizinkan"],
          [],
          [
            "Outlet",
            "Slug outlet",
            "Cakupan akun",
            "Jumlah akun",
            ...reportMetrics.map((key) => reportMetricLabels[key]),
          ],
          ...report.outlets.map((o) => [
            o.name,
            o.slug,
            o.accountScope === "ALL"
              ? "Semua akun outlet"
              : "Hanya akun ditugaskan",
            o.accountCount,
            ...reportMetrics.map((key) => o.metrics[key]),
          ]),
          [
            "TOTAL CAKUPAN TERPILIH",
            "",
            "",
            "",
            ...reportMetrics.map((key) => report.totals[key]),
          ],
          [],
          ["Tanggal WIB", "Uang masuk", "Uang keluar"],
          ...report.trend.map((d) => [d.date, d.inflow, d.outflow]),
        ];
        return { csv: csvRows(rows), outletCount: report.outlets.length };
      },
      { isolationLevel: "RepeatableRead", maxWait: 10000, timeout: 20000 },
    );
  }
}
