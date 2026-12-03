"use client";
import type { KitchenOrder } from "@dineflow/contracts";
import { Empty, ErrorMessage, Loading } from "../../components/ui";
import { OrderCard } from "../../features/pos/order-card";
import { useResource } from "../../lib/hooks";
export default function Kitchen() {
  const { data, error, loading, reload } = useResource<KitchenOrder[]>(
    "/kitchen",
    true,
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">DAPUR</span>
          <h1>Siapkan dengan hati.</h1>
          <p>Pesanan diterima dan siap untuk dikerjakan.</p>
        </div>
      </div>
      <ErrorMessage message={error} />
      {loading ? (
        <Loading />
      ) : (
        <div className="queue-grid">
          {data?.map((o) => (
            <OrderCard order={o} key={o.id} reload={reload} kitchen />
          ))}
        </div>
      )}
      {!data?.length && !loading && (
        <Empty>Semua pesanan sudah ditangani.</Empty>
      )}
    </>
  );
}
