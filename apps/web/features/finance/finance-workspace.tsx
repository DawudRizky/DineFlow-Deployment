"use client";
import {
  businessDate,
  hasPermission,
  classificationLabels,
  formatDateTime,
  money,
  type FinanceSummary,
  type JournalView,
  type StaffIdentity,
  defaultDashboardLayout,
  dashboardWidgetLabels,
} from "@dineflow/contracts";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useState } from "react";
import { Dialog } from "../../components/dialog";
import { Empty, ErrorMessage, Field, Loading } from "../../components/ui";
import { mutate } from "../../lib/api";
import { useAction, useResource } from "../../lib/hooks";
import { AccountManagement } from "./account-management";
import { CategoryManagement } from "./category-management";
import { PaymentAccountSettings } from "./payment-account-settings";
import { downloadCsv } from "../../lib/download";
const TransactionForm = dynamic(() => import("./transaction-form").then(m => m.TransactionForm), { loading: Loading });
const CashflowChart = dynamic(() => import("./cashflow-chart").then(m => m.CashflowChart), { loading: Loading });
const EvidencePanel = dynamic(() => import("./evidence-panel").then(m => m.EvidencePanel), { loading: Loading });
const DashboardPreferences = dynamic(() => import("./dashboard-preferences").then(m => m.DashboardPreferences), { loading: Loading });
export function FinanceWorkspace({
  section = "dashboard",
}: {
  section?: string;
}) {
  const user = useResource<StaffIdentity>("/auth/me");
  const [from, setFrom] = useState(() => businessDate().slice(0, 7) + "-01");
  const [to, setTo] = useState(businessDate);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const q = `from=${from}&to=${to}`;
  const allowed = hasPermission(user.data, "finance.read");
  const [editingDashboard, setEditingDashboard] = useState(false);
  const summary = useResource<FinanceSummary>(
    allowed && section !== "categories" ? `/finance/summary?${q}` : null,
    true,
  );
  const history = useResource<{ items: JournalView[]; hasMore: boolean }>(
    allowed && ["dashboard", "transactions", "transfers", "reports"].includes(section)
      ? `/finance/transactions?${q}&page=${page}&search=${encodeURIComponent(search)}`
      : null,
    true,
  );
  const categories = useResource<{ id: string; name: string }[]>(
    allowed && ["transactions", "transfers"].includes(section) ? "/finance/categories" : null,
  );
  const reload = async () => {
    await Promise.all([
      summary.reload(),
      history.reload(),
      categories.reload(),
    ]);
  };
  const action = useAction(reload);
  const [success, setSuccess] = useState("");
  const [evidence, setEvidence] = useState<string | null>(null);
  const [reverse, setReverse] = useState<{ id: string; key: string } | null>(
    null,
  );
  if (user.loading) return <Loading />;
  if (!allowed)
    return <Empty>Akses keuangan tidak tersedia untuk peran ini.</Empty>;
  const can = (p: import("@dineflow/contracts").Permission) =>
    hasPermission(user.data, p);
  const writable = can("transaction.reverse");
  const posting =
    section === "transfers"
      ? can("transaction.transfer") || can("settlement.manage")
      : can("transaction.create");
  const s = summary.data;
  const labels: Record<string, string> = {
    dashboard: "Dashboard cashflow",
    transactions: "Transaksi keuangan",
    accounts: "Akun keuangan",
    categories: "Kategori transaksi",
    transfers: "Transfer & pencairan",
    reports: "Laporan cashflow",
  };
  return (
    <>
      {editingDashboard && <DashboardPreferences layout={user.data?.dashboardLayout ?? defaultDashboardLayout()} onClose={() => setEditingDashboard(false)} onSaved={user.reload} />}
      <div className="page-heading">
        <div>
          <span className="eyebrow">KEUANGAN BISNIS</span>
          <h1>{labels[section]}</h1>
          <p>
            {user.data?.organization?.name} / {user.data?.outletName} / IDR /
            WIB
          </p>
        </div>
        <div className="actions">
        {section === "dashboard" && <button className="button secondary" onClick={() => setEditingDashboard(true)}>Atur kartu</button>}
        {section === "accounts" && <Link className="button secondary" prefetch={false} href="/finance/categories">Kelola kategori</Link>}
        {can("transaction.create") && (
          <Link className="button" href="/finance/transactions">
            Catat transaksi
          </Link>
        )}
        </div>
      </div>
      <div className="panel inline-form">
        <Field label="Dari tanggal">
          <input
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
          />
        </Field>
        <Field label="Sampai tanggal">
          <input
            type="date"
            value={to}
            max={businessDate()}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
          />
        </Field>
        <button
          className="button secondary"
          onClick={() => {
            setFrom(businessDate());
            setTo(businessDate());
            setPage(1);
          }}
        >
          Hari ini
        </button>
        <button
          className="button secondary"
          onClick={() => {
            setFrom(businessDate().slice(0, 7) + "-01");
            setTo(businessDate());
            setPage(1);
          }}
        >
          Bulan ini
        </button>
      </div>
      <ErrorMessage
        message={
          summary.error || history.error || categories.error || action.error
        }
      />
      {success && (
        <p className="success" role="status">
          {success}
        </p>
      )}
      {user.data?.accountScope === "SELECTED" && (
        <p className="notice">
          Data hanya mencakup akun yang ditugaskan kepada Anda. Transfer lintas
          cakupan ditampilkan sebagai pergerakan akun dengan detail terbatas.
        </p>
      )}
      {summary.loading ? (
        <Loading />
      ) : (
        s && (
          <>
            {["dashboard", "reports"].includes(section) && (
              <>
                <div className="stats finance-stats">
                  {(section === "dashboard" ? user.data?.dashboardLayout ?? defaultDashboardLayout() : defaultDashboardLayout()).filter(w => w.visible).map(({ id }) => (
                    <div key={id}>
                      <span>{dashboardWidgetLabels[id]}</span>
                      <strong>{money(s[id])}</strong>
                      <small>
                        {id === "available" || id === "pending"
                          ? "Saldo akhir periode"
                          : "Dalam periode terpilih"}
                      </small>
                    </div>
                  ))}
                </div>
                <section className="panel">
                  <h2>Pergerakan arus kas</h2>
                  <p className="muted">
                    Uang masuk/keluar mencakup akun tersedia dan dana tertunda.
                    Transfer dan saldo awal dikecualikan. Arus kas bersih
                    berbeda dari laba.
                  </p>
                  <CashflowChart trend={s.trend} />
                  <p>
                    Saldo sebelum periode: <strong>{money(s.opening)}</strong> /
                    Saldo akhir seluruh akun:{" "}
                    <strong>{money(s.closing)}</strong>
                  </p>
                  <p className="muted">
                    Saldo awal dibukukan dalam periode: {money(s.openingPosted)}
                    {!!s.scopeMovements && (
                      <>
                        <br />
                        Pergerakan lintas cakupan akun:{" "}
                        {money(s.scopeMovements)}
                      </>
                    )}
                    . Saldo akhir = saldo sebelum periode + saldo awal dibukukan
                    + arus kas bersih.
                  </p>
                </section>
              </>
            )}
            {["dashboard", "accounts"].includes(section) && (
              <AccountManagement
                accounts={s.accounts}
                writable={can("account.update")}
                allowCreate={section === "accounts" && can("account.create")}
                onSaved={reload}
              />
            )}
            {section === "accounts" && can("payment.mapping.manage") && (
              <PaymentAccountSettings
                accounts={s.accounts}
                writable={can("payment.mapping.manage")}
                onSaved={reload}
              />
            )}
            {["transactions", "transfers"].includes(section) && posting && (
              <TransactionForm
                accounts={s.accounts}
                categories={categories.data ?? []}
                onSaved={reload}
                transfer={section === "transfers"}
                permissions={user.data?.permissions}
              />
            )}
          </>
        )
      )}
      {section === "categories" && (
        <CategoryManagement
          writable={can("category.manage")}
          onSaved={reload}
        />
      )}
      {["dashboard", "transactions", "transfers", "reports"].includes(
        section,
      ) && (
        <section className="panel table-scroll">
          <div className="page-heading">
            <h2>Riwayat jurnal</h2>
            <Field label="Cari keterangan">
              <input
                value={search}
                maxLength={100}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </Field>
            {section === "reports" && can("report.export") && (
              <button
                className="button secondary"
                disabled={action.busy}
                onClick={() =>
                  void action.run(async () => {
                    const result = await import("../../lib/api").then(
                      ({ api }) => api<{ csv: string }>(`/finance/export?${q}`),
                    );
                    downloadCsv(result.csv, `cashflow-${from}-${to}.csv`);
                  })
                }
              >
                Ekspor CSV periode ini
              </button>
            )}
          </div>
          {history.loading ? (
            <Loading />
          ) : !history.data?.items.length ? (
            <Empty>Belum ada jurnal yang sesuai filter.</Empty>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Tanggal WIB</th>
                  <th>Klasifikasi</th>
                  <th>Keterangan</th>
                  <th>Perubahan akun</th>
                  <th>Sumber</th>
                  <th>Dokumen</th>
                  {writable && <th>Koreksi</th>}
                </tr>
              </thead>
              <tbody>
                {history.data.items.map((j) => (
                  <tr key={j.id}>
                    <td>{formatDateTime(j.effectiveAt)}</td>
                    <td>{classificationLabels[j.classification]}</td>
                    <td>
                      {j.description}
                      <small className="muted">
                        {j.category?.name} {j.reference}
                      </small>
                    </td>
                    <td>
                      {j.entries.map((e) => (
                        <div key={e.account.id}>
                          {e.account.name}: {e.amount > 0 ? "+" : ""}
                          {money(e.amount)}
                        </div>
                      ))}
                    </td>
                    <td>{j.source}</td>
                    <td>
                      {j.complete && can("attachment.read") && (
                        <button
                          className="button secondary"
                          onClick={() => setEvidence(j.id)}
                        >
                          Bukti transaksi
                        </button>
                      )}
                      {j.paymentId && can("pos.refund") && (
                        <Link
                          className="button secondary"
                          href={`/finance/refunds/${j.paymentId}`}
                        >
                          Refund pembayaran
                        </Link>
                      )}
                    </td>
                    {writable && (
                      <td>
                        {j.source === "MANUAL" &&
                        !j.reversalOfId &&
                        !j.reversals.length ? (
                          <button
                            className="button secondary"
                            disabled={action.busy}
                            onClick={() =>
                              setReverse({ id: j.id, key: crypto.randomUUID() })
                            }
                          >
                            Balikkan
                          </button>
                        ) : j.reversals.length ? (
                          "Sudah dibalik"
                        ) : j.reversalOfId ? (
                          "Pembalikan"
                        ) : j.source === "POS_REFUND" ? (
                          "Refund tercatat"
                        ) : (
                          "Pembayaran POS"
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="inline-form">
            <button
              className="button secondary"
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Sebelumnya
            </button>
            <span>Halaman {page}</span>
            <button
              className="button secondary"
              disabled={!history.data?.hasMore}
              onClick={() => setPage((p) => p + 1)}
            >
              Berikutnya
            </button>
          </div>
        </section>
      )}
      {evidence && (
        <Dialog label="Bukti transaksi" onClose={() => setEvidence(null)}>
          <EvidencePanel journalId={evidence} />
          <button
            className="button secondary"
            onClick={() => setEvidence(null)}
          >
            Tutup dialog
          </button>
        </Dialog>
      )}
      {reverse && (
        <Dialog
          label="Balikkan jurnal"
          onClose={() => {
            if (!action.busy) setReverse(null);
          }}
        >
          <h2>Balikkan transaksi?</h2>
          <p>
            Jurnal asli tetap tersimpan. Saldo dikoreksi pada waktu pembalikan.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const reason = new FormData(e.currentTarget).get("reason");
              void action.run(async () => {
                await mutate(
                  `/finance/transactions/${reverse.id}/reverse`,
                  { reason },
                  reverse.key,
                );
                setReverse(null);
                setSuccess("Pembalikan berhasil dibukukan.");
              });
            }}
          >
            <Field label="Alasan pembalikan">
              <input name="reason" required minLength={3} maxLength={500} />
            </Field>
            <ErrorMessage message={action.error} />
            <div className="inline-form">
              <button
                type="button"
                className="button secondary"
                disabled={action.busy}
                onClick={() => setReverse(null)}
              >
                Batal
              </button>
              <button className="button" disabled={action.busy}>
                Konfirmasi pembalikan
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
