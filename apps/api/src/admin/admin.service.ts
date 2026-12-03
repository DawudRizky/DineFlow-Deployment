import { normalizeEmail } from "../auth/identity-policy";
import { voidedOrderStatuses } from "@dineflow/contracts";
import {
  activeSessionStatuses,
  businessDayRange,
  categorySchema,
  menuSchema,
  paginationLimits,
  settingsSchema,
  staffSchema,
  type SalesReport,
} from "@dineflow/contracts";
import { Injectable } from "@nestjs/common";
import { z } from "zod";
import { Identity } from "../auth/auth";
import { hashPassword } from "../auth/passwords";
import { audit, ensure, event, token } from "../core/commands";
import { Database } from "../core/database";
import { ensureOwnerRemains } from "./staff-policy";
@Injectable()
export class AdminService {
  constructor(private readonly db: Database) {}
  async category(
    user: Identity,
    input: z.infer<typeof categorySchema>,
    id?: string,
  ) {
    return this.db.serial(async (tx) => {
      if (id)
        ensure(
          await tx.category.findFirst({
            where: { id, outletId: user.outletId },
          }),
          "Kategori tidak ditemukan",
        );
      const result = id
        ? await tx.category.update({ where: { id }, data: input })
        : await tx.category.create({
            data: { ...input, outletId: user.outletId },
          });
      await audit(tx, user.outletId, user.id, "catalog.category", result.id);
      await event(tx, user.outletId, "menu.updated", result.id);
      return result;
    });
  }
  async menu(user: Identity, input: z.infer<typeof menuSchema>, id?: string) {
    return this.db.serial(async (tx) => {
      ensure(
        await tx.category.findFirst({
          where: { id: input.categoryId, outletId: user.outletId },
        }),
        "Kategori tidak valid",
      );
      if (id) {
        ensure(
          await tx.menuItem.findFirst({
            where: { id, outletId: user.outletId },
          }),
          "Menu tidak ditemukan",
        );
        await tx.modifierGroup.deleteMany({ where: { menuItemId: id } });
      }
      const { groups, ...data } = input;
      const nested = groups.map((g) => ({
        name: g.name,
        min: g.min,
        max: g.max,
        options: { create: g.options },
      }));
      const result = id
        ? await tx.menuItem.update({
            where: { id },
            data: {
              ...data,
              version: { increment: 1 },
              groups: { create: nested },
            },
          })
        : await tx.menuItem.create({
            data: {
              ...data,
              outletId: user.outletId,
              groups: { create: nested },
            },
          });
      await audit(tx, user.outletId, user.id, "catalog.menu", result.id);
      await event(tx, user.outletId, "menu.updated", result.id);
      return result;
    });
  }
  async archive(user: Identity, id: string) {
    return this.db.serial(async (tx) => {
      ensure(
        await tx.menuItem.findFirst({ where: { id, outletId: user.outletId } }),
        "Menu tidak ditemukan",
      );
      await tx.menuItem.update({
        where: { id },
        data: { archived: true, version: { increment: 1 } },
      });
      await audit(tx, user.outletId, user.id, "catalog.archive", id);
      await event(tx, user.outletId, "menu.updated", id);
      return { ok: true };
    });
  }
  async table(user: Identity, label: string, id?: string, rotate = false) {
    return this.db.serial(async (tx) => {
      if (id)
        ensure(
          await tx.diningTable.findFirst({
            where: { id, outletId: user.outletId },
          }),
          "Meja tidak ditemukan",
        );
      const result = id
        ? await tx.diningTable.update({
            where: { id },
            data: rotate ? { token: token() } : { label },
          })
        : await tx.diningTable.create({
            data: { outletId: user.outletId, label, token: token() },
          });
      await audit(
        tx,
        user.outletId,
        user.id,
        rotate ? "table.rotate" : "table.save",
        result.id,
      );
      return result;
    });
  }
  async removeTable(user: Identity, id: string) {
    return this.db.serial(async (tx) => {
      ensure(
        await tx.diningTable.findFirst({
          where: { id, outletId: user.outletId },
        }),
        "Meja tidak ditemukan",
      );
      ensure(
        !(await tx.diningSession.findFirst({
          where: { tableId: id, status: { in: [...activeSessionStatuses] } },
        })),
        "Meja masih memiliki sesi aktif",
      );
      await tx.diningTable.update({ where: { id }, data: { active: false } });
      await audit(tx, user.outletId, user.id, "table.archive", id);
      return { ok: true };
    });
  }
  staff(outletId: string) {
    return this.db.user.findMany({
      where: { outletId },
      select: { id: true, email: true, name: true, role: true, active: true },
      orderBy: { name: "asc" },
    });
  }
  async saveStaff(
    user: Identity,
    input: z.infer<typeof staffSchema>,
    id?: string,
  ) {
    const passwordHash = await hashPassword(input.password);
    return this.db.serial(async (tx) => {
      if (id) {
        const current = await tx.user.findFirst({
          where: { id, outletId: user.outletId },
        });
        ensure(current, "Staf tidak ditemukan");
        await ensureOwnerRemains(tx, current, { role: input.role });
        await tx.staffSession.deleteMany({ where: { userId: id } });
      }
      const { password: _password, ...data } = input;
      const result = id
        ? await tx.user.update({
            where: { id },
            data: { ...data, email: normalizeEmail(data.email), passwordHash },
          })
        : await tx.user.create({
            data: {
              ...data,
              email: normalizeEmail(data.email),
              passwordHash,
              outletId: user.outletId,
            },
          });
      await audit(tx, user.outletId, user.id, "staff.save", result.id);
      return { id: result.id };
    });
  }
  async disableStaff(user: Identity, id: string) {
    return this.db.serial(async (tx) => {
      const current = await tx.user.findFirst({
        where: { id, outletId: user.outletId },
      });
      ensure(current, "Staf tidak ditemukan");
      await ensureOwnerRemains(tx, current, { active: false });
      await tx.user.update({ where: { id }, data: { active: false } });
      await tx.staffSession.deleteMany({ where: { userId: id } });
      await audit(tx, user.outletId, user.id, "staff.disable", id);
      return { ok: true };
    });
  }
  async settings(user: Identity, input: z.infer<typeof settingsSchema>) {
    return this.db.serial(async (tx) => {
      const result = await tx.outlet.update({
        where: { id: user.outletId },
        data: input,
      });
      await audit(tx, user.outletId, user.id, "settings.save", user.outletId);
      await event(tx, user.outletId, "menu.updated", user.outletId);
      return result;
    });
  }
  async report(
    outletId: string,
    from: string,
    to: string,
  ): Promise<SalesReport> {
    const { start, end } = businessDayRange(from, to);
    ensure(
      Number.isFinite(start.getTime()) &&
        Number.isFinite(end.getTime()) &&
        start <= end,
      "Rentang tanggal tidak valid",
    );
    const bills = await this.db.bill.findMany({
      where: {
        outletId,
        status: "PAID",
        payment: { status: "SUCCEEDED", createdAt: { gte: start, lte: end } },
      },
      include: { payment: true },
    });
    const total = bills.reduce((s, b) => s + b.total, 0);
    const methods: Record<string, number> = {};
    const items: Record<string, { quantity: number; sales: number }> = {};
    for (const bill of bills) {
      methods[bill.payment!.method] =
        (methods[bill.payment!.method] ?? 0) + bill.total;
      for (const line of bill.lines as {
        name: string;
        quantity: number;
        unitPrice: number;
      }[]) {
        const item = items[line.name] ?? { quantity: 0, sales: 0 };
        item.quantity += line.quantity;
        item.sales += line.quantity * line.unitPrice;
        items[line.name] = item;
      }
    }
    return {
      from,
      to,
      total,
      subtotal: bills.reduce((s, b) => s + b.subtotal, 0),
      tax: bills.reduce((s, b) => s + b.tax, 0),
      service: bills.reduce((s, b) => s + b.service, 0),
      transactions: bills.length,
      average: bills.length ? Math.round(total / bills.length) : 0,
      methods,
      items: Object.entries(items)
        .map(([name, v]) => ({ name, ...v }))
        .sort((a, b) => b.quantity - a.quantity),
      unpaid: await this.db.bill.count({
        where: { outletId, status: "ISSUED" },
      }),
      cancelled: await this.db.order.count({
        where: {
          outletId,
          status: { in: [...voidedOrderStatuses] },
          createdAt: { gte: start, lte: end },
        },
      }),
    };
  }
  audit(outletId: string) {
    return this.db.audit.findMany({
      where: { outletId },
      orderBy: { createdAt: "desc" },
      take: paginationLimits.audit,
    });
  }
}
