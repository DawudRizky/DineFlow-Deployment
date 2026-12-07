"use client";
import { useState } from "react";
import {
  businessDate,
  hasPermission,
  money,
  reportMetricLabels,
  type ConsolidatedOptions,
  type ConsolidatedReport,
  type StaffIdentity,
} from "@dineflow/contracts";
import { useAction, useResource } from "../../lib/hooks";
import { api } from "../../lib/api";
import { downloadCsv } from "../../lib/download";
import { Empty, ErrorMessage, Field, Loading } from "../../components/ui";
import { CashflowChart } from "./cashflow-chart";
export function ConsolidatedWorkspace() {
  const user = useResource<StaffIdentity>("/auth/me");
  const allowed = hasPermission(user.data, "finance.read");
  const options = useResource<ConsolidatedOptions>(
    allowed ? "/finance/consolidated/options" : null,
    true,
  );
  const [from, setFrom] = useState(() => businessDate().slice(0, 7) + "-01");
  const [to, setTo] = useState(businessDate);
  const [selected, setSelected] = useState<string[] | null>(null);
  const ids =
    selected ?? options.data?.outlets.slice(0, 20).map((o) => o.id) ?? [];
  const valid = ids.length > 0 && ids.length <= 20;
  const query = `from=${from}&to=${to}&outlets=${encodeURIComponent([...ids].sort().join(","))}`;
  const report = useResource<ConsolidatedReport>(
    allowed && options.data && valid ? `/finance/consolidated?${query}` : null,
    true,
  );
  const action = useAction();
  const r = report.data;
  if (user.loading) return <Loading />;
  if (!allowed) return <Empty>Akses laporan keuangan tidak tersedia.</Empty>;
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">LAPORAN BISNIS</span>
          <h1>Laporan gabungan outlet</h1>
          <p>{options.data?.businessName} · IDR · WIB</p>
        </div>
        <button
          className="button secondary"
          disabled={!r?.canExport || action.busy || report.loading}
          onClick={() =>
            void action.run(async () => {
              const result = await api<{ csv: string }>(
                `/finance/consolidated/export?${query}`,
              );
              downloadCsv(result.csv, `cashflow-gabungan-${from}-${to}.csv`);
            })
          }
        >
          Ekspor CSV gabungan
        </button>
      </div>
      <p className="notice">
        Angka hanya mencakup outlet dan akun yang dipilih serta diizinkan untuk
        Anda. Total ini belum tentu mencakup seluruh bisnis. Mengubah filter
        tidak mengganti workspace aktif.
      </p>
      <ErrorMessage
        message={user.error || options.error || report.error || action.error}
      />
      <section className="panel">
        <h2>Cakupan laporan</h2>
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
              max={businessDate()}
              onChange={(e) => setTo(e.target.value)}
            />
          </Field>
          <button
            className="button secondary"
            onClick={() => {
              setFrom(businessDate());
              setTo(businessDate());
            }}
          >
            Hari ini
          </button>
        </div>
        <p className="muted">
          Pilih 1–20 outlet dalam bisnis ini. Cakupan akun mengikuti penugasan
          Anda pada masing-masing outlet.
        </p>
        {options.loading ? (
          <Loading />
        ) : options.data?.outlets.length ? (
          <fieldset>
            <legend>Outlet yang diizinkan</legend>
            {options.data.outlets.map((o) => (
              <label className="option" key={o.id}>
                <input
                  type="checkbox"
                  checked={ids.includes(o.id)}
                  disabled={!ids.includes(o.id) && ids.length >= 20}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked
                        ? [...ids, o.id]
                        : ids.filter((id) => id !== o.id),
                    )
                  }
                />
                {o.name} —{" "}
                {o.accountScope === "ALL"
                  ? "Semua akun outlet"
                  : "Hanya akun ditugaskan"}
                {!o.canExport ? " · Ekspor tidak diizinkan" : ""}
              </label>
            ))}
          </fieldset>
        ) : (
          <Empty>Belum ada outlet dengan akses laporan.</Empty>
        )}
        {!ids.length && (
          <p>Pilih setidaknya satu outlet untuk melihat laporan.</p>
        )}
        {r && !r.canExport && (
          <p className="muted">
            Ekspor memerlukan izin ekspor pada setiap outlet terpilih.
          </p>
        )}
      </section>
      {report.loading ? (
        <Loading />
      ) : (
        r && (
          <>
            <div className="stats finance-stats">
              {(
                [
                  "available",
                  "pending",
                  "inflow",
                  "outflow",
                  "net",
                  "sales",
                ] as const
              ).map((key) => (
                <div key={key}>
                  <span>{reportMetricLabels[key]}</span>
                  <strong>{money(r.totals[key])}</strong>
                  <small>{r.outlets.length} outlet terpilih</small>
                </div>
              ))}
            </div>
            <section className="panel">
              <h2>Rekonsiliasi saldo gabungan</h2>
              <p>
                Saldo sebelum periode {money(r.totals.opening)} + saldo awal
                dibukukan {money(r.totals.openingPosted)} + arus kas bersih{" "}
                {money(r.totals.net)} + pergerakan lintas cakupan{" "}
                {money(r.totals.scopeMovements)} = saldo akhir{" "}
                <strong>{money(r.totals.closing)}</strong>.
              </p>
              <p className="muted">
                Saldo mencakup dana tertunda. Transfer di dalam cakupan tidak
                menambah pendapatan. Penjualan neto dikurangi refund pada
                tanggal refund.
              </p>
            </section>
            <section className="panel">
              <h2>Arus kas harian gabungan</h2>
              <CashflowChart trend={r.trend} />
            </section>
            <section className="panel table-scroll">
              <h2>Perbandingan outlet</h2>
              <table>
                <thead>
                  <tr>
                    <th>Outlet / cakupan</th>
                    <th>Saldo akhir</th>
                    <th>Uang masuk</th>
                    <th>Uang keluar</th>
                    <th>Arus kas bersih</th>
                    <th>Penjualan neto refund</th>
                  </tr>
                </thead>
                <tbody>
                  {r.outlets.map((o) => (
                    <tr key={o.id}>
                      <td>
                        {o.name}
                        <small>{o.slug}</small>
                        <small>
                          {o.accountScope === "ALL"
                            ? "Semua akun outlet"
                            : "Hanya akun ditugaskan"}{" "}
                          · {o.accountCount} akun
                        </small>
                      </td>
                      {(
                        [
                          "closing",
                          "inflow",
                          "outflow",
                          "net",
                          "sales",
                        ] as const
                      ).map((key) => (
                        <td key={key}>{money(o.metrics[key])}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th>Total cakupan terpilih</th>
                    {(
                      ["closing", "inflow", "outflow", "net", "sales"] as const
                    ).map((key) => (
                      <th key={key}>{money(r.totals[key])}</th>
                    ))}
                  </tr>
                </tfoot>
              </table>
            </section>
          </>
        )
      )}
    </>
  );
}
