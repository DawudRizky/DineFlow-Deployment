"use client";
import type { PageInfo } from "@dineflow/contracts";

export function Pagination({ data, loading, onPageChange, label = "Daftar" }: {
  data?: PageInfo | null; loading?: boolean; onPageChange: (page: number) => void; label?: string;
}) {
  const start = data?.total ? (data.page - 1) * data.pageSize + 1 : 0;
  const end = data ? Math.min(data.page * data.pageSize, data.total) : 0;
  return <nav className="actions" aria-label={`Halaman ${label}`} aria-busy={loading}>
    <span role="status">{loading ? "Memuat data…" : data ? `${start}–${end} dari ${data.total} data · Halaman ${data.totalPages ? data.page : 0} dari ${data.totalPages} · ${data.pageSize} per halaman` : "Data belum tersedia"}</span>
    <button className="button secondary" disabled={loading || !data || data.page <= 1} onClick={() => data && onPageChange(1)}>Pertama</button>
    <button className="button secondary" disabled={loading || !data || data.page <= 1} onClick={() => data && onPageChange(data.page - 1)}>Sebelumnya</button>
    <button className="button secondary" disabled={loading || !data?.hasMore} onClick={() => data && onPageChange(data.page + 1)}>Berikutnya</button>
    <button className="button secondary" disabled={loading || !data?.hasMore} onClick={() => data && onPageChange(data.totalPages)}>Terakhir</button>
  </nav>;
}
