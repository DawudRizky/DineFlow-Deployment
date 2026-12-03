"use client";
import {
  Order,
  fulfillmentFlow,
  money,
  statusLabels,
} from "@dineflow/contracts";
import { LineItems } from "../../components/line-items";
import { Badge, Empty, ErrorMessage, Loading } from "../../components/ui";
import { useResource } from "../../lib/hooks";
export function OrderStatusView({ token }: { token?: string }) {
  const { data, error, loading } = useResource<Order[]>(
    `/public/orders${token ? `/${token}` : ""}`,
    true,
  );
  if (loading) return <Loading />;
  return (
    <>
      <ErrorMessage message={error} />
      {data?.length === 0 && (
        <Empty>Belum ada pesanan dari perangkat ini.</Empty>
      )}
      {data?.map((o) => (
        <article className="panel order-status" key={o.id}>
          <div className="section-heading">
            <div>
              <span className="eyebrow">PESANANMU</span>
              <h2>{o.number}</h2>
            </div>
            <Badge status={o.status} />
          </div>
          <ol className="timeline">
            {fulfillmentFlow.map((s, i) => (
              <li
                key={s}
                className={
                  fulfillmentFlow.findIndex((status) => status === o.status) >=
                  i
                    ? "done"
                    : ""
                }
              >
                {statusLabels[s]}
              </li>
            ))}
          </ol>
          {o.reason && <p className="error">{o.reason}</p>}
          <LineItems lines={o.lines} />
          <div className="total">
            <strong>Subtotal pesanan</strong>
            <strong>{money(o.subtotal)}</strong>
          </div>
          <p className="muted">
            Pembayaran di kasir. Pajak dan layanan dihitung pada tagihan akhir.
          </p>
        </article>
      ))}
    </>
  );
}
