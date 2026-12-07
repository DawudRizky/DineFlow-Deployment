"use client";
import { useState, useRef } from "react";
import {
  formatDateTime,
  money,
  refundSchema,
  type RefundPaymentView,
  type z,
} from "@dineflow/contracts";
import { useResource, useAction } from "../../lib/hooks";
import { mutate } from "../../lib/api";
import { ErrorMessage, Field, Loading } from "../../components/ui";
import { Dialog } from "../../components/dialog";
import { EvidencePanel } from "./evidence-panel";
export function RefundWorkspace({ paymentId }: { paymentId: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const resource = useResource<RefundPaymentView>(
    `/finance/payments/${paymentId}/refunds`,
    true,
  );
  const action = useAction(resource.reload);
  const [review, setReview] = useState<{
    input: z.infer<typeof refundSchema>;
    key: string;
  } | null>(null);
  const [success, setSuccess] = useState("");
  const [evidence, setEvidence] = useState<string | null>(null);
  if (resource.loading) return <Loading />;
  const data = resource.data;
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">PENGEMBALIAN DANA</span>
          <h1>Refund pembayaran</h1>
          <p>{data?.billNumber}</p>
        </div>
      </div>
      <ErrorMessage message={resource.error || action.error} />
      {success && (
        <p className="success" role="status">
          {success}
        </p>
      )}
      {data && (
        <>
          <div className="stats">
            {[
              ["Pembayaran asli", data.paid],
              ["Sudah direfund", data.refunded],
              ["Sisa dapat direfund", data.remaining],
            ].map(([label, value]) => (
              <div key={label}>
                <span>{label}</span>
                <strong>{money(Number(value))}</strong>
              </div>
            ))}
          </div>
          <section className="panel">
            <h2>Catat dana yang dikembalikan</h2>
            <p>
              Pengembalian dilakukan secara manual di luar aplikasi. Pencatatan
              ini mengurangi saldo akun dan penjualan neto pada tanggal hari
              ini. Struk asli dan status pelayanan tetap tersimpan.
            </p>
            {data.remaining > 0 ? (
              <form
                ref={formRef}
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void action.run(async () => {
                    const input = refundSchema.parse({
                      accountId: f.get("accountId"),
                      amount: Number(f.get("amount")),
                      reason: f.get("reason"),
                      reference: f.get("reference"),
                      verified: f.get("verified") === "on",
                    });
                    setReview({ input, key: crypto.randomUUID() });
                  });
                }}
              >
                <div className="form-grid">
                  <Field label="Akun pengembalian dana">
                    <select name="accountId" required defaultValue="">
                      <option value="" disabled>
                        Pilih akun
                      </option>
                      {data.accounts.map((a) => (
                        <option value={a.id} key={a.id}>
                          {a.name} · {money(a.balance)}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Nominal refund (Rp)">
                    <input
                      name="amount"
                      type="number"
                      min={1}
                      max={data.remaining}
                      step={1}
                      required
                    />
                  </Field>
                  <Field label="Alasan refund">
                    <input
                      name="reason"
                      required
                      minLength={3}
                      maxLength={500}
                    />
                  </Field>
                  <Field label="Referensi pengembalian (opsional)">
                    <input name="reference" maxLength={100} />
                  </Field>
                </div>
                <label className="option">
                  <input name="verified" type="checkbox" required />
                  Dana sudah dikembalikan kepada pelanggan dari akun yang
                  dipilih.
                </label>
                <button className="button" disabled={action.busy}>
                  Tinjau refund
                </button>
              </form>
            ) : (
              <p>Seluruh pembayaran telah direfund.</p>
            )}
          </section>
          <section className="panel table-scroll">
            <h2>Riwayat refund</h2>
            <table>
              <thead>
                <tr>
                  <th>Waktu WIB</th>
                  <th>Nominal</th>
                  <th>Alasan / referensi</th>
                  <th>Bukti</th>
                </tr>
              </thead>
              <tbody>
                {data.refunds.map((r) => (
                  <tr key={r.id}>
                    <td>{formatDateTime(r.createdAt)}</td>
                    <td>{money(r.amount)}</td>
                    <td>
                      {r.reason}
                      <small>{r.reference}</small>
                    </td>
                    <td>
                      <button
                        className="button secondary"
                        onClick={() => setEvidence(r.journalId)}
                      >
                        Bukti transaksi
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
      {review && (
        <Dialog
          label="Tinjau refund"
          onClose={() => {
            if (!action.busy) setReview(null);
          }}
        >
          <h2>Konfirmasi pencatatan refund</h2>
          <p>
            {money(review.input.amount)} dari{" "}
            {data?.accounts.find((a) => a.id === review.input.accountId)?.name}
          </p>
          <p>{review.input.reason}</p>
          <p>
            Catatan refund bersifat permanen. Pastikan dana benar-benar sudah
            dikembalikan.
          </p>
          <ErrorMessage message={action.error} />
          <button
            className="button"
            disabled={action.busy}
            onClick={() =>
              void action.run(async () => {
                await mutate(
                  `/finance/payments/${paymentId}/refunds`,
                  review.input,
                  review.key,
                );
                setReview(null);
                formRef.current?.reset();
                setSuccess("Refund berhasil dicatat di ledger.");
              })
            }
          >
            Konfirmasi & catat refund
          </button>
        </Dialog>
      )}
      {evidence && (
        <Dialog label="Bukti refund" onClose={() => setEvidence(null)}>
          <EvidencePanel journalId={evidence} />
          <button
            className="button secondary"
            onClick={() => setEvidence(null)}
          >
            Tutup dialog
          </button>
        </Dialog>
      )}
    </>
  );
}
