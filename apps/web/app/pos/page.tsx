"use client";
import {
  isKitchenPending,
  type Session,
  isVoidedOrder,
  paginationLimits,
} from "@dineflow/contracts";

import { ChefHat, ClipboardList, Clock3 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Empty, ErrorMessage, Loading } from "../../components/ui";
import { OrderCard, QueueOrder } from "../../features/pos/order-card";
import { NewSaleButton } from "../../features/pos/new-sale-button";
import { Badge } from "../../components/ui";
import { useResource } from "../../lib/hooks";
export default function POS() {
  const { data, error, loading, reload } = useResource<QueueOrder[]>(
    "/pos/orders",
    true,
  );
  const takeaway = useResource<Session[]>("/pos/sessions/takeaway", true);
  const [filter, setFilter] = useState("active");
  const orders = data ?? [];
  const pending = orders.filter((o) => o.status === "PENDING").length;
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">RUANG KASIR</span>
          <h1>Siap melayani hari ini.</h1>
          <p>Pesanan masuk, dapur bergerak, pelanggan senang.</p>
        </div>
        <div className="actions">
          <NewSaleButton />
          <Link className="button secondary" href="/pos/tables">
            Meja (opsional)
          </Link>
        </div>
      </div>
      <div className="stats">
        <div>
          <Clock3 />
          <span>Pesanan menunggu</span>
          <strong>{pending}</strong>
          <small>Perlu konfirmasi kasir</small>
        </div>
        <div>
          <ChefHat />
          <span>Sedang diproses</span>
          <strong>
            {orders.filter((o) => isKitchenPending(o.status)).length}
          </strong>
          <small>Dalam alur dapur</small>
        </div>
        <div>
          <ClipboardList />
          <span>Pesanan termuat</span>
          <strong>{orders.length}</strong>
          <small>Maksimal {paginationLimits.queue} pesanan terbaru</small>
        </div>
      </div>
      {!!takeaway.data?.length && (
        <section className="panel">
          <h2>Penjualan bawa pulang</h2>
          <div className="actions">
            {takeaway.data.map((sale) => (
              <Link
                className="button secondary"
                key={sale.id}
                href={"/pos/tables/" + sale.id}
              >
                {sale.orders[0]?.number ?? "Penjualan baru"}{" "}
                <Badge status={sale.status} />
              </Link>
            ))}
          </div>
        </section>
      )}
      <ErrorMessage message={takeaway.error} />
      <div className="section-heading">
        <h2>
          Antrean pesanan <span className="count">{pending}</span>
        </h2>
        <select
          aria-label="Filter pesanan"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="active">Pesanan aktif</option>
          <option value="PENDING">Menunggu kasir</option>
          <option value="all">Semua terbaru</option>
        </select>
      </div>
      <ErrorMessage message={error} />
      {loading ? (
        <Loading />
      ) : (
        <div className="queue-grid">
          {orders
            .filter(
              (o) =>
                filter === "all" ||
                (filter === "active"
                  ? o.status !== "SERVED" && !isVoidedOrder(o.status)
                  : o.status === filter),
            )
            .map((o) => (
              <OrderCard order={o} key={o.id} reload={reload} />
            ))}
        </div>
      )}
      {!loading && !orders.length && (
        <Empty>Belum ada pesanan. Pesanan pelanggan akan muncul di sini.</Empty>
      )}
    </>
  );
}
