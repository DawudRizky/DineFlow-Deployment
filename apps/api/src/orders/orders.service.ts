import {
  isNonVoidBill,
  canHandOverTakeaway,
  voidedOrderStatuses,
  OrderInput,
  OrderStatus,
  isVoidedOrder,
  kitchenQueueStatuses,
  kitchenTargetStatuses,
  orderLimits,
  paginationLimits,
  quoteSelection,
  reasonLimits,
  transitions,
} from "@dineflow/contracts";
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Identity } from "../auth/auth";
import { menuDetails } from "../catalog/catalog.queries";
import {
  Commands,
  audit,
  ensure,
  event,
  number,
  token,
} from "../core/commands";
import { Database } from "../core/database";
import { OutboxWakeup } from "../core/outbox-wakeup";
import { attachPrintStatus } from "../printing/print-status";
import { TablesService } from "../tables/tables.service";
import { kitchenLines, kitchenOrder } from "./order.presenters";
import { orderDetails } from "./order.queries";
@Injectable()
export class OrdersService {
  constructor(
    private readonly db: Database,
    private readonly commands: Commands,
    private readonly tables: TablesService,
    private readonly wakeup?: OutboxWakeup,
  ) {}
  async submit(
    input: OrderInput,
    key: string | undefined,
    caller: { user: Identity } | { guestToken?: string; expectedSessionId?: string },
  ) {
    const guest =
      "guestToken" in caller
        ? await this.tables.guest(caller.guestToken)
        : null;
    const user = "user" in caller ? caller.user : null;
    if (guest && "expectedSessionId" in caller && caller.expectedSessionId)
      ensure(guest.sessionId === caller.expectedSessionId, "Konteks pesanan berubah. Periksa status pesanan sebelum mengirim ulang.");
    const sessionId = guest?.sessionId ?? input.sessionId;
    ensure(sessionId, "Pilih sesi meja");
    const order = await this.commands.run(
      `${guest?.id ?? user?.id}:order`,
      key,
      input,
      async (tx) => {
        const session = await tx.diningSession.findFirst({
          where: {
            id: sessionId,
            ...(user ? { outletId: user.outletId } : {}),
          },
        });
        ensure(
          session && session.status === "OPEN",
          "Sesi tidak terbuka untuk pesanan",
        );
        const items = await tx.menuItem.findMany({
          where: {
            id: { in: [...new Set(input.items.map((line) => line.menuItemId))] },
            outletId: session.outletId,
            available: true,
            archived: false,
            category: { active: true },
          },
          include: menuDetails,
        });
        const itemsById = new Map(items.map((item) => [item.id, item]));
        const lines = input.items.map((line) => {
          const item = itemsById.get(line.menuItemId);
          ensure(item, "Menu habis atau tidak tersedia");
          const quote = quoteSelection(item, line.modifierOptionIds);
          ensure(quote.ok, quote.ok ? "" : quote.message);
          const { unitPrice, modifiers } = quote;
          if (
            item.version !== line.expectedCatalogVersion ||
            unitPrice !== line.expectedUnitPriceMinor
          )
            throw new ConflictException({
              code: "PRICE_CHANGED",
              message: `Harga ${item.name} berubah. Tinjau harga terbaru sebelum mengirim.`,
              menuItemId: item.id,
              currentCatalogVersion: item.version,
              currentUnitPriceMinor: unitPrice,
            });
          return {
            menuItemId: item.id,
            name: item.name,
            quantity: line.quantity,
            unitPrice,
            note: line.note,
            modifiers,
          };
        });
        const subtotal = lines.reduce(
          (s, l) => s + l.unitPrice * l.quantity,
          0,
        );
        ensure(
          subtotal <= orderLimits.maxSubtotal,
          "Nilai pesanan melebihi batas",
        );
        const order = await tx.order.create({
          data: {
            outletId: session.outletId,
            sessionId,
            guestId: guest?.id,
            publicToken: token(),
            number: number("ORD"),
            subtotal,
            lines: { create: lines },
          },
          include: { lines: true },
        });
        await event(tx, session.outletId, "order.created", order.id, guest?.id);
        await audit(
          tx,
          session.outletId,
          guest?.id ?? user!.id,
          "order.create",
          order.id,
        );
        return order;
      },
    );
    this.wakeup?.notify();
    return order;
  }
  list(outletId: string, kitchen = false, filter: "active" | "PENDING" | "all" = "all", page = 1) {
    return this.db.order
      .findMany({
        where: {
          outletId,
          ...(kitchen ? { status: { in: [...kitchenQueueStatuses] } } : {}),
          ...(!kitchen && filter !== "all" ? { status: { in: filter === "PENDING" ? ["PENDING"] : ["PENDING", ...kitchenQueueStatuses] } } : {}),
        },
        include: {
          ...orderDetails,
          session: { select: { table: { select: { label: true } } } },
        },
        orderBy: [{ createdAt: !kitchen && filter !== "all" ? "asc" : "desc" }, { id: "asc" }],
        take: paginationLimits.queue,
        skip: (page - 1) * paginationLimits.queue,
      })
      .then(async (orders) =>
        kitchen
          ? orders.map(kitchenOrder)
          : await attachPrintStatus(this.db, outletId, orders),
      );
  }
  async own(raw: string | undefined, publicToken?: string) {
    const guest = await this.tables.guest(raw);
    const orders = await this.db.order.findMany({
      where: { guestId: guest.id, ...(publicToken ? { publicToken } : {}) },
      include: { lines: true },
      orderBy: { createdAt: "desc" },
    });
    if (publicToken && !orders.length)
      throw new NotFoundException("Pesanan tidak ditemukan");
    return orders;
  }
  async transition(
    user: Identity,
    id: string,
    target: OrderStatus,
    key?: string,
    reason?: string,
  ) {
    return this.commands.run(
      `${user.id}:order:${id}:${target}`,
      key,
      { reason },
      async (tx) => {
        const order = await tx.order.findFirst({
          where: { id, outletId: user.outletId },
          include: {
            lines: true,
            ticket: true,
            outlet: true,
            session: { include: { bills: true, table: true } },
          },
        });
        ensure(order, "Pesanan tidak ditemukan");
        ensure(
          transitions[order.status as OrderStatus].includes(target) ||
            (target === "SERVED" &&
              order.session.tableId === null &&
              user.role !== "KITCHEN" &&
              canHandOverTakeaway(
                order.status,
                order.session.bills.some((bill) => bill.status === "PAID"),
              )),
          "Perubahan status tidak diizinkan",
        );
        if (isVoidedOrder(target)) {
          ensure(
            reason && reason.length >= reasonLimits.min,
            "Alasan wajib diisi",
          );
          ensure(
            !order.session.bills.some(isNonVoidBill),
            "Tagihan sudah diterbitkan/dibayar",
          );
          if (target === "CANCELLED")
            ensure(user.role === "OWNER", "Pembatalan memerlukan owner");
        }
        if (user.role === "KITCHEN")
          ensure(
            kitchenTargetStatuses.some((status) => status === target),
            "Aksi tidak diizinkan",
          );
        if (target === "ACCEPTED") {
          const previous = await tx.ticket.count({
            where: { order: { sessionId: order.sessionId } },
          });
          await tx.ticket.create({
            data: {
              orderId: id,
              kind: previous ? "ADD_ON" : "INITIAL",
              snapshot: {
                number: order.number,
                outlet: {
                  name: order.outlet.name,
                  paperWidth: order.outlet.paperWidth,
                  table: order.session.table?.label ?? null,
                },
                lines: kitchenLines(order.lines),
              },
            },
          });
        }
        if (target === "CANCELLED" && order.ticket) {
          await tx.correctionTicket.create({
            data: {
              orderId: id,
              snapshot: {
                ...(order.ticket.snapshot as Record<
                  string,
                  import("../generated/prisma/client").Prisma.InputJsonValue
                >),
                kind: "CANCELLATION",
                reason: reason!,
              },
            },
          });
        }
        const result = await tx.order.update({
          where: { id },
          data: { status: target, reason },
          include: orderDetails,
        });
        const action = `order.${target.toLowerCase()}`;
        await audit(tx, user.outletId, user.id, action, id, reason);
        await event(tx, user.outletId, action, id, order.guestId);
        if (
          target === "SERVED" &&
          order.session.tableId === null &&
          order.session.bills.some((bill) => bill.status === "PAID")
        ) {
          const remaining = await tx.order.count({
            where: {
              sessionId: order.sessionId,
              status: { notIn: ["SERVED", ...voidedOrderStatuses] },
            },
          });
          if (!remaining)
            await this.tables.closeWithinTransaction(tx, user, order.sessionId);
        }
        return result;
      },
    );
  }
}
