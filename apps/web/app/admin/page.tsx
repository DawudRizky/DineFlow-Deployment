"use client";
import type { SalesReport } from "@dineflow/contracts";

import {
  businessDate,
  formatDateTime,
  money,
  paymentMethodLabel,
} from "@dineflow/contracts";
import { useState } from "react";
import { Empty, ErrorMessage, Field, Loading } from "../../components/ui";
import { useResource } from "../../lib/hooks";
interface Audit {
  id: string;
  action: string;
  entityId: string;
  reason: string | null;
  createdAt: string;
}
export default function Admin() {
  const [from, setFrom] = useState(businessDate);
  const [to, setTo] = useState(businessDate);
  const r = useResource<SalesReport>(
    `/admin/reports/sales?from=${from}&to=${to}`,
    true,
  );
  const logs = useResource<Audit[]>("/admin/audit");
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">RINGKASAN USAHA</span>
          <h1>Lihat bagaimana harimu tumbuh.</h1>
          <p>Angka berasal dari pembayaran yang berhasil dicatat.</p>
        </div>
        <div className="inline-form">
          <Field label="Dari tanggal">
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </Field>
          <Field label="Sampai tanggal">
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </Field>
        </div>
      </div>
      <ErrorMessage message={r.error} />
      {r.loading ? (
        <Loading />
      ) : (
        r.data && (
          <>
            <div className="stats">
              <div>
                <span>Penjualan termasuk pajak & layanan</span>
                <strong>{money(r.data.total)}</strong>
                <small>Sudah lunas · bukan laba</small>
              </div>
              <div>
                <span>Transaksi lunas</span>
                <strong>{r.data.transactions}</strong>
                <small>Setiap pembayaran dihitung sekali</small>
              </div>
              <div>
                <span>Rata-rata transaksi</span>
                <strong>{money(r.data.average)}</strong>
                <small>Dalam rentang tanggal terpilih</small>
              </div>
            </div>
            <div className="report-grid">
              <section className="panel">
                <h2>Pengembalian dana dalam periode</h2>
                <p>
                  Refund: <strong>{money(r.data.refunds ?? 0)}</strong>
                </p>
                <p>
                  Penerimaan neto setelah refund:{" "}
                  <strong>{money(r.data.netReceipts ?? r.data.total)}</strong>
                </p>
                <p className="muted">
                  Penjualan di atas tetap bruto. Refund dihitung pada tanggal
                  pengembalian, termasuk pembayaran dari periode sebelumnya.
                </p>
              </section>
              <section className="panel">
                <h2>Komponen penjualan</h2>
                {[
                  ["Penjualan produk", r.data.subtotal],
                  ["Service charge", r.data.service],
                  ["Pajak", r.data.tax],
                ].map(([label, value]) => (
                  <div className="line-item" key={label}>
                    <span>{label}</span>
                    <strong>{money(Number(value))}</strong>
                  </div>
                ))}
                <p className="muted">
                  {r.data.unpaid} tagihan belum lunas saat ini ·{" "}
                  {r.data.cancelled} pesanan ditolak/dibatalkan dalam rentang
                  tanggal.
                </p>
              </section>
              <section className="panel">
                <h2>Metode pembayaran</h2>
                {Object.entries(r.data.methods).map(([m, v]) => (
                  <div className="line-item" key={m}>
                    <span>{paymentMethodLabel(m)}</span>
                    <strong>{money(v)}</strong>
                  </div>
                ))}
                {!Object.keys(r.data.methods).length && (
                  <Empty>Belum ada pembayaran.</Empty>
                )}
              </section>
            </div>
            <section className="panel table-scroll">
              <h2>Menu favorit</h2>
              <table>
                <thead>
                  <tr>
                    <th>Produk</th>
                    <th>Jumlah</th>
                    <th>Penjualan produk</th>
                  </tr>
                </thead>
                <tbody>
                  {r.data.items.map((i) => (
                    <tr key={i.name}>
                      <td>{i.name}</td>
                      <td>{i.quantity}</td>
                      <td>{money(i.sales)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        )
      )}
      <section className="panel table-scroll">
        <h2>Jejak aktivitas terbaru</h2>
        <ErrorMessage message={logs.error} />
        <table>
          <thead>
            <tr>
              <th>Waktu WIB</th>
              <th>Tindakan</th>
              <th>Referensi</th>
              <th>Alasan</th>
            </tr>
          </thead>
          <tbody>
            {logs.data?.map((l) => (
              <tr key={l.id}>
                <td>{formatDateTime(l.createdAt)}</td>
                <td>{l.action}</td>
                <td>{l.entityId}</td>
                <td>{l.reason ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
