import { isPrintOutcome } from "@dineflow/contracts";
import { Injectable } from "@nestjs/common";
import { Identity } from "../auth/auth";
import { audit, ensure } from "../core/commands";
import { Database } from "../core/database";
@Injectable()
export class PrintingService {
  constructor(private readonly db: Database) {}
  async document(user: Identity, type: string, id: string) {
    ensure(["kot", "bill", "receipt"].includes(type), "Dokumen tidak valid");
    const copies = await this.db.printAttempt.count({
      where: { outletId: user.outletId, type, documentId: id },
    });
    if (type === "kot") {
      const ticket = await this.db.ticket.findFirst({
        where: { id, order: { outletId: user.outletId } },
        include: { order: { select: { status: true } } },
      });
      const correction = ticket
        ? null
        : await this.db.correctionTicket.findFirst({
            where: { id, order: { outletId: user.outletId } },
            include: { order: { select: { status: true } } },
          });
      const document = ticket ?? correction;
      ensure(document, "Tiket tidak ditemukan");
      return {
        type,
        id,
        copies,
        ...(document.snapshot as Record<string, unknown>),
        kind: ticket?.kind ?? "CANCELLATION",
        status: document.order.status,
        createdAt: document.createdAt,
      };
    }
    const bill = await this.db.bill.findFirst({
      where: { id, outletId: user.outletId },
      include: { payment: true },
    });
    ensure(bill, "Tagihan tidak ditemukan");
    if (type === "receipt")
      ensure(bill.status === "PAID" && bill.payment, "Belum ada pembayaran");
    return { type, copies, ...bill, outlet: bill.outletSnapshot };
  }
  async attempt(user: Identity, type: string, id: string) {
    await this.document(user, type, id);
    return this.db.serial(async (tx) => {
      const attempt = await tx.printAttempt.create({
        data: {
          outletId: user.outletId,
          userId: user.id,
          type,
          documentId: id,
        },
      });
      await audit(tx, user.outletId, user.id, "print.request", id);
      return attempt;
    });
  }
  async outcome(user: Identity, id: string, status: string) {
    return this.db.serial(async (tx) => {
      const attempt = await tx.printAttempt.findFirst({
        where: { id, outletId: user.outletId },
      });
      ensure(attempt, "Cetakan tidak ditemukan");
      ensure(isPrintOutcome(status), "Status cetak tidak valid");
      await audit(
        tx,
        user.outletId,
        user.id,
        `print.${status.toLowerCase()}`,
        attempt.documentId,
      );
      return tx.printAttempt.update({ where: { id }, data: { status } });
    });
  }
}
