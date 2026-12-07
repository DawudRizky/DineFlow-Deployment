"use client";
import { printDocumentUrl } from "../../../lib/routes";
import {
  paginationLimits,
  hasPermission,
  type StaffIdentity,
} from "@dineflow/contracts";

import {
  locationLabel,
  Bill,
  formatDateTime,
  money,
} from "@dineflow/contracts";
import Link from "next/link";
import { useState } from "react";
import { Badge, Empty, ErrorMessage, Loading } from "../../../components/ui";
import { useResource } from "../../../lib/hooks";
type Transaction = Bill & {
  createdAt: string;
  session: { table: { label: string } | null };
};
export default function Transactions() {
  const user = useResource<StaffIdentity>("/auth/me");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const r = useResource<Transaction[]>(
    `/pos/transactions?search=${encodeURIComponent(search)}&page=${page}`,
    true,
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">TRANSAKSI</span>
          <h1>Setiap transaksi tercatat.</h1>
          <p>Tagihan, pembayaran, dan riwayat pelayanan.</p>
        </div>
        <input
          placeholder="Cari nomor / meja"
          aria-label="Cari transaksi"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
      </div>
      <ErrorMessage message={r.error} />
      {r.loading ? (
        <Loading />
      ) : (
        <div className="panel table-scroll">
          <table>
            <thead>
              <tr>
                <th>Tagihan</th>
                <th>Meja</th>
                <th>Waktu WIB</th>
                <th>Total</th>
                <th>Status</th>
                <th>Dokumen</th>
              </tr>
            </thead>
            <tbody>
              {r.data?.map((b) => (
                <tr key={b.id}>
                  <td>
                    {b.number}
                    <small>Versi {b.version}</small>
                  </td>
                  <td>{locationLabel(b.session.table)}</td>
                  <td>{formatDateTime(b.createdAt)}</td>
                  <td>{money(b.total)}</td>
                  <td>
                    <Badge status={b.status} />
                    {!!b.payment?.refunds?.length && (
                      <small>
                        {b.payment.refunds.reduce((s, r) => s + r.amount, 0) >=
                        b.total
                          ? "Refund penuh"
                          : "Refund sebagian"}
                        :{" "}
                        {money(
                          b.payment.refunds.reduce((s, r) => s + r.amount, 0),
                        )}
                      </small>
                    )}
                  </td>
                  <td>
                    <Link
                      href={printDocumentUrl(
                        b.status === "PAID" ? "receipt" : "bill",
                        b.id,
                      )}
                      target="_blank"
                    >
                      Lihat / cetak
                    </Link>
                    {b.payment && hasPermission(user.data, "pos.refund") && (
                      <Link
                        className="button secondary"
                        href={`/finance/refunds/${b.payment.id}`}
                      >
                        Refund pembayaran
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!r.data?.length && <Empty>Tidak ada transaksi ditemukan.</Empty>}
        </div>
      )}
      <div className="actions">
        <button
          className="button secondary"
          disabled={page === 1}
          onClick={() => setPage(page - 1)}
        >
          Sebelumnya
        </button>
        <span>Halaman {page}</span>
        <button
          className="button secondary"
          disabled={(r.data?.length ?? 0) < paginationLimits.history}
          onClick={() => setPage(page + 1)}
        >
          Berikutnya
        </button>
      </div>
    </>
  );
}
