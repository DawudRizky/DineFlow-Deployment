"use client";
import { printDocumentUrl } from "../lib/routes";
import { Order } from "@dineflow/contracts";
import Link from "next/link";
export function OrderDocuments({ order }: { order: Order }) {
  return (
    <>
      {order.ticket && (
        <div>
          <Link
            className="button secondary"
            target="_blank"
            href={printDocumentUrl("kot", order.ticket.id)}
          >
            Cetak tiket dapur
          </Link>
          {order.ticket.printStatus !== "CONFIRMED" && (
            <small className="print-warning">
              {order.ticket.printStatus === "UNPRINTED"
                ? "Belum dicetak"
                : "Hasil cetak belum dikonfirmasi"}
            </small>
          )}
        </div>
      )}
      {order.correctionTicket && (
        <div>
          <Link
            className="button danger"
            target="_blank"
            href={printDocumentUrl("kot", order.correctionTicket.id)}
          >
            Cetak tiket pembatalan
          </Link>
          {order.correctionTicket.printStatus !== "CONFIRMED" && (
            <small className="print-warning">
              Teruskan pembatalan ke dapur
            </small>
          )}
        </div>
      )}
    </>
  );
}
