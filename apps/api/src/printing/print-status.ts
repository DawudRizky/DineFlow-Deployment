import { Database } from "../core/database";
export async function attachPrintStatus<
  T extends {
    ticket: { id: string } | null;
    correctionTicket?: { id: string } | null;
  },
>(db: Database, outletId: string, orders: T[]) {
  const ids = orders.flatMap((o) =>
    [o.ticket?.id, o.correctionTicket?.id].filter((id): id is string => !!id),
  );
  const attempts = ids.length
    ? await db.printAttempt.findMany({
        where: { outletId, type: "kot", documentId: { in: ids } },
        orderBy: { createdAt: "desc" },
      })
    : [];
  const latest = new Map<string, string>();
  for (const a of attempts)
    if (!latest.has(a.documentId)) latest.set(a.documentId, a.status);
  return orders.map((o) => ({
    ...o,
    ticket: o.ticket
      ? { ...o.ticket, printStatus: latest.get(o.ticket.id) ?? "UNPRINTED" }
      : null,
    correctionTicket: o.correctionTicket
      ? {
          ...o.correctionTicket,
          printStatus: latest.get(o.correctionTicket.id) ?? "UNPRINTED",
        }
      : null,
  }));
}
