"use client";
import type { KitchenOrder, QueueOrder } from "@dineflow/contracts";
import {
  locationLabel,
  reasonTextSchema,
  OrderStatus,
  formatTime,
  fulfillmentActions,
  money,
  nextFulfillment,
  reasonLimits,
} from "@dineflow/contracts";
import Link from "next/link";
import { useState } from "react";
import { LineItems } from "../../components/line-items";
import { OrderDocuments } from "../../components/order-documents";
import { Badge, ErrorMessage, Field } from "../../components/ui";
import { changeOrderStatus } from "./order-commands";
import { useAction } from "../../lib/hooks";
export type { QueueOrder } from "@dineflow/contracts";
export function OrderCard(
  props: (
    | { order: QueueOrder; kitchen?: false }
    | { order: KitchenOrder; kitchen: true }
  ) & { reload: () => Promise<void> },
) {
  const { order: o, reload } = props;
  const kitchen = props.kitchen ?? false;
  const action = useAction(reload);
  const [reason, setReason] = useState("");
  const [reject, setReject] = useState(false);
  const target = nextFulfillment[o.status];
  function status(status: OrderStatus) {
    return action.run(() => changeOrderStatus(o.id, status, reason, kitchen));
  }
  return (
    <article className="panel queue-card">
      <div className="section-heading">
        <span className="table-label">{locationLabel(o.session.table)}</span>
        <Badge status={o.status} />
      </div>
      <div className="order-meta">
        <strong>{o.number}</strong>
        <time>{formatTime(o.createdAt)}</time>
      </div>
      {props.kitchen ? (
        <LineItems lines={props.order.lines} showPrices={false} />
      ) : (
        <LineItems lines={props.order.lines} />
      )}
      {!props.kitchen && (
        <div className="total">
          <span>Subtotal</span>
          <strong>{money(props.order.subtotal)}</strong>
        </div>
      )}
      <ErrorMessage message={action.error} />
      {reject && (
        <Field label="Alasan penolakan">
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            minLength={reasonLimits.min}
            maxLength={reasonLimits.max}
          />
        </Field>
      )}
      <div className="actions">
        {target && (
          <button
            className="button"
            disabled={action.busy}
            onClick={() => void status(target)}
          >
            {fulfillmentActions[target]}
          </button>
        )}
        {o.status === "PENDING" &&
          !kitchen &&
          (reject ? (
            <button
              className="button danger"
              disabled={
                !reasonTextSchema.safeParse(reason).success || action.busy
              }
              onClick={() => void status("REJECTED")}
            >
              Konfirmasi tolak
            </button>
          ) : (
            <button
              className="button secondary"
              onClick={() => setReject(true)}
            >
              Tolak
            </button>
          ))}
        {!props.kitchen && <OrderDocuments order={props.order} />}
        {!props.kitchen && (
          <Link
            className="text-button"
            href={`/pos/tables/${props.order.sessionId}`}
          >
            {props.order.session.table ? "Lihat meja" : "Lihat transaksi"}
          </Link>
        )}
      </div>
      {!props.kitchen && props.order.ticket && o.status === "ACCEPTED" && (
        <small className="muted">
          Periksa tiket dapur dan cetak sebelum diteruskan.
        </small>
      )}
    </article>
  );
}
