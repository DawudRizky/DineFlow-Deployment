import type { Prisma } from "../generated/prisma/client";
import { authCookies } from "../auth/identity-policy";
import { resolveGuest } from "../auth/guest-identity";
import {
  activeSessionStatuses,
  paginationLimits,
  isActiveSession,
  isVoidedOrder,
  reasonLimits,
  sessionLifetimes,
} from "@dineflow/contracts";
import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { cookieOptions, Identity } from "../auth/auth";
import { audit, Commands, ensure, event, hash, token } from "../core/commands";
import { createJoinCredentials, expiresAfter } from "../core/credentials";
import { Database } from "../core/database";
import { orderDetails } from "../orders/order.queries";
import { attachPrintStatus } from "../printing/print-status";
@Injectable()
export class TablesService {
  constructor(
    private readonly db: Database,
    private readonly commands: Commands,
  ) {}
  list(outletId: string) {
    return this.db.diningTable.findMany({
      where: { outletId, active: true },
      include: {
        sessions: {
          where: { status: { in: [...activeSessionStatuses] } },
          include: {
            orders: { select: { status: true } },
            bills: { include: { payment: true } },
          },
        },
      },
      orderBy: { label: "asc" },
    });
  }
  async open(user: Identity, tableId: string, key?: string) {
    return this.commands.run(
      `${user.id}:open:${tableId}`,
      key,
      {},
      async (tx) => {
        const table = await tx.diningTable.findFirst({
          where: { id: tableId, outletId: user.outletId, active: true },
        });
        ensure(table, "Meja tidak tersedia");
        ensure(
          !(await tx.diningSession.findFirst({
            where: { tableId, status: { in: [...activeSessionStatuses] } },
          })),
          "Meja masih aktif",
        );
        const { code, ...joinCredentials } = createJoinCredentials();
        const session = await tx.diningSession.create({
          data: {
            tableId,
            outletId: user.outletId,
            openedBy: user.id,
            ...joinCredentials,
          },
        });
        await audit(tx, user.outletId, user.id, "session.open", session.id);
        await event(tx, user.outletId, "table.session_changed", session.id);
        return { session, code };
      },
    );
  }
  async joinById(
    slug: string,
    tableId: string,
    code: string | undefined,
    req: Request,
    res: Response,
  ) {
    const table = await this.db.diningTable.findFirst({
      where: { id: tableId, active: true, outlet: { slug } },
      select: { token: true },
    });
    if (!table) throw new NotFoundException("Meja tidak tersedia di toko ini");
    return this.join(table.token, code, req, res);
  }
  async join(
    tableToken: string,
    code: string | undefined,
    req: Request,
    res: Response,
  ) {
    const result = await this.db.serial(async (tx) => {
      const table = await tx.diningTable.findFirst({
        where: { token: tableToken, active: true },
        include: { outlet: true },
      });
      if (!table) throw new UnauthorizedException("Meja atau kode tidak valid");
      let session = await tx.diningSession.findFirst({
        where: {
          tableId: table.id,
          status: "OPEN",
          ...(!table.outlet.convenienceMode
            ? {
                joinCodeHash: hash(code ?? ""),
                joinExpiresAt: { gt: new Date() },
              }
            : {}),
        },
      });
      if (!session && table.outlet.convenienceMode) {
        ensure(
          !(await tx.diningSession.findFirst({
            where: { tableId: table.id, status: "BILLING" },
          })),
          "Meja sedang ditagih",
        );
        session = await tx.diningSession.create({
          data: {
            tableId: table.id,
            outletId: table.outletId,
            joinCodeHash: hash(token()),
            joinExpiresAt: expiresAfter(sessionLifetimes.joinCode),
          },
        });
        await audit(
          tx,
          table.outletId,
          "guest",
          "session.auto_open",
          session.id,
        );
        await event(tx, table.outletId, "table.session_changed", session.id);
      }
      if (!session)
        throw new UnauthorizedException(
          "Sesi belum dibuka atau kode salah/kedaluwarsa",
        );
      return this.issueGuestAccess(
        tx,
        session.id,
        req.cookies[authCookies.guest],
      );
    });
    return this.replyAccess(result, res);
  }
  private async issueGuestAccess(
    tx: Prisma.TransactionClient,
    sessionId: string,
    previous?: string,
  ) {
    const existing = await resolveGuest(tx, previous);
    if (existing?.sessionId === sessionId) return { sessionId, raw: previous! };
    const raw = token();
    await tx.guest.create({
      data: {
        sessionId,
        tokenHash: hash(raw),
        expiresAt: expiresAfter(sessionLifetimes.guest),
      },
    });
    return { sessionId, raw };
  }
  private replyAccess(
    result: { sessionId: string; raw: string },
    res: Response,
  ) {
    res.cookie(authCookies.guest, result.raw, {
      ...cookieOptions(),
      maxAge: sessionLifetimes.guest,
    });
    return { sessionId: result.sessionId };
  }
  async joinTakeaway(slug: string, req: Request, res: Response) {
    const result = await this.db.serial(async (tx) => {
      const outlet = await tx.outlet.findUnique({ where: { slug } });
      if (!outlet) throw new NotFoundException("Toko tidak ditemukan");
      const existing = await resolveGuest(tx, req.cookies[authCookies.guest]);
      if (
        existing &&
        existing.session.outletId === outlet.id &&
        existing.session.tableId === null &&
        isActiveSession(existing.session.status)
      )
        return {
          sessionId: existing.sessionId,
          raw: req.cookies[authCookies.guest] as string,
        };
      const { code: _code, ...credentials } = createJoinCredentials();
      const session = await tx.diningSession.create({
        data: { outletId: outlet.id, ...credentials },
      });
      return this.issueGuestAccess(
        tx,
        session.id,
        req.cookies[authCookies.guest],
      );
    });
    return this.replyAccess(result, res);
  }
  openTakeaway(user: Identity, key?: string) {
    return this.commands.run(user.id + ":takeaway", key, {}, async (tx) => {
      const { code: _code, ...credentials } = createJoinCredentials();
      const session = await tx.diningSession.create({
        data: { outletId: user.outletId, openedBy: user.id, ...credentials },
      });
      await audit(tx, user.outletId, user.id, "sale.open", session.id);
      await event(tx, user.outletId, "sale.opened", session.id);
      return { session };
    });
  }
  listTakeaway(outletId: string) {
    return this.db.diningSession.findMany({
      where: {
        outletId,
        tableId: null,
        status: { in: [...activeSessionStatuses] },
        OR: [{ openedBy: { not: null } }, { orders: { some: {} } }],
      },
      include: {
        table: true,
        orders: true,
        bills: { include: { payment: true } },
      },
      orderBy: { openedAt: "desc" },
      take: paginationLimits.queue,
    });
  }
  rotateCode(user: Identity, id: string, key?: string) {
    return this.commands.run(
      `${user.id}:join-code:${id}`,
      key,
      {},
      async (tx) => {
        const session = await tx.diningSession.findFirst({
          where: { id, outletId: user.outletId, status: "OPEN" },
        });
        ensure(session && session.tableId, "Kode hanya tersedia untuk meja");
        const { code, ...joinCredentials } = createJoinCredentials();
        await tx.diningSession.update({
          where: { id },
          data: {
            ...joinCredentials,
          },
        });
        await audit(tx, user.outletId, user.id, "session.rotate_code", id);
        return { code };
      },
    );
  }
  async guest(raw?: string, ordering = false) {
    if (!raw)
      throw new UnauthorizedException("Masukkan kode meja terlebih dahulu");
    const guest = await resolveGuest(this.db, raw);
    if (!guest) throw new UnauthorizedException("Akses pelanggan kedaluwarsa");
    if (ordering)
      ensure(
        guest.session.status === "OPEN",
        "Meja sedang ditagih atau sudah ditutup",
      );
    return guest;
  }
  async detail(outletId: string, id: string) {
    const session = await this.db.diningSession.findFirst({
      where: { id, outletId },
      include: {
        table: true,
        orders: {
          include: orderDetails,
          orderBy: { createdAt: "asc" },
        },
        bills: { include: { payment: true }, orderBy: { version: "desc" } },
      },
    });
    if (!session) throw new NotFoundException("Sesi tidak ditemukan");
    const { joinCodeHash: _secret, ...safe } = session;
    return {
      ...safe,
      orders: await attachPrintStatus(this.db, outletId, safe.orders),
    };
  }
  async close(user: Identity, id: string, key?: string, reason?: string) {
    return this.commands.run(user.id + ":close:" + id, key, { reason }, (tx) =>
      this.closeWithinTransaction(tx, user, id, reason),
    );
  }
  async closeWithinTransaction(
    tx: Prisma.TransactionClient,
    user: Identity,
    id: string,
    reason?: string,
  ) {
    const session = await tx.diningSession.findFirst({
      where: { id, outletId: user.outletId },
      include: { orders: true, bills: true },
    });
    ensure(session && isActiveSession(session.status), "Sesi tidak aktif");
    const chargeable = session.orders.filter((o) => !isVoidedOrder(o.status));
    const paid = session.bills.some((b) => b.status === "PAID");
    if (chargeable.length) {
      ensure(paid, "Tagihan belum dibayar");
      ensure(
        chargeable.every((o) => o.status === "SERVED") ||
          (user.role === "OWNER" &&
            reason &&
            reason.length >= reasonLimits.min),
        "Masih ada makanan belum disajikan",
      );
    } else
      ensure(
        user.role === "OWNER" && reason && reason.length >= reasonLimits.min,
        "Pembatalan sesi kosong memerlukan owner dan alasan",
      );
    await tx.diningSession.update({
      where: { id },
      data: { status: paid ? "CLOSED" : "CANCELLED", closedAt: new Date() },
    });
    await audit(tx, user.outletId, user.id, "session.close", id, reason);
    await event(tx, user.outletId, "table.session_changed", id);
    return { ok: true };
  }
}
