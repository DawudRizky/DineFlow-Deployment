"use client";
import {
  locationLabel,
  printOutcomeOptions,
  type PrintDocument,
  isVoidedOrder,
  formatDateTime,
  money,
  paymentMethodLabel,
} from "@dineflow/contracts";
import { use, useState } from "react";
import { ReceiptIdentityHeader } from "../../../../components/receipt-identity";
import { AmountSummary } from "../../../../components/amount-summary";
import { ErrorMessage, Loading } from "../../../../components/ui";
import { api, mutate } from "../../../../lib/api";
import { useAction, useResource } from "../../../../lib/hooks";
export default function Print({
  params,
}: {
  params: Promise<{ type: string; id: string }>;
}) {
  const { type, id } = use(params);
  const r = useResource<PrintDocument>(`/printing/${type}/${id}`);
  const a = useAction();
  const [attempt, setAttempt] = useState("");
  if (r.loading) return <Loading />;
  if (!r.data) return <ErrorMessage message={r.error} />;
  const d = r.data;
  const kot = d.type === "kot";
  async function print() {
    await a.run(async () => {
      const result = await mutate<{ id: string }>(
        `/printing/${type}/${id}/attempts`,
      );
      setAttempt(result.id);
      window.print();
      await api(`/printing/attempts/${result.id}`, {
        method: "PATCH",
        body: { status: "UNKNOWN" },
      });
    });
  }
  return (
    <main className="print-page">
      <div className="print-controls">
        <h1>
          Pratinjau{" "}
          {kot ? "tiket dapur" : type === "bill" ? "tagihan" : "struk"}
        </h1>
        <p>
          Pilih kertas {d.outlet.paperWidth} mm. Nonaktifkan header/footer
          browser.
        </p>
        <button
          className="button"
          disabled={a.busy}
          onClick={() => void print()}
        >
          Cetak dokumen
        </button>
        {attempt && (
          <div className="actions">
            <span>Apakah hasil fisik berhasil dicetak?</span>
            {printOutcomeOptions.map(({ value: s, label }) => (
              <button
                className="button secondary"
                key={s}
                onClick={() =>
                  void a.run(async () => {
                    await api(`/printing/attempts/${attempt}`, {
                      method: "PATCH",
                      body: { status: s },
                    });
                    setAttempt("");
                    await r.reload();
                  })
                }
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <ErrorMessage message={r.error || a.error} />
      </div>
      <style>{`@media print { @page { size: ${d.outlet.paperWidth}mm 297mm; margin: 2mm; } }`}</style>
      <article
        className="thermal"
        style={{ width: `${Number(d.outlet.paperWidth) - 6}mm` }}
      >
        {kot ? (
          <h2>{d.outlet.name}</h2>
        ) : (
          <ReceiptIdentityHeader identity={d.outlet} />
        )}
        <h3>
          {kot
            ? "TIKET DAPUR"
            : type === "receipt"
              ? "LUNAS"
              : d.status === "VOID"
                ? "BATAL / VOID"
                : d.status === "PAID"
                  ? "TAGIHAN SUDAH DIBAYAR"
                  : "BELUM LUNAS"}
        </h3>
        {d.copies > 0 && (
          <strong>SALINAN · Percobaan cetak sebelumnya: {d.copies}</strong>
        )}
        {kot && (
          <p>
            {d.kind === "CANCELLATION"
              ? "PEMBATALAN — JANGAN DISIAPKAN"
              : d.kind === "ADD_ON"
                ? "PESANAN TAMBAHAN"
                : "PESANAN BARU"}
            {isVoidedOrder(d.status) ? " · DIBATALKAN" : ""}
          </p>
        )}
        <p>
          {d.number}
          {d.version ? ` · v${d.version}` : ""}
          <br />
          {locationLabel(d.outlet.table ? { label: d.outlet.table } : null)}
          <br />
          {formatDateTime(d.createdAt)} WIB
        </p>
        {d.reason && <p>Alasan: {d.reason}</p>}
        <hr />
        {d.lines.map((l, i) => (
          <div className="thermal-line" key={i}>
            <div>
              <strong>
                {l.quantity}× {l.name}
              </strong>
              {!kot && "unitPrice" in l && (
                <span>{money(l.unitPrice * l.quantity)}</span>
              )}
            </div>
            {l.modifiers.length > 0 && (
              <small>{l.modifiers.map((m) => m.name).join(", ")}</small>
            )}
            {l.note && <small>Catatan: {l.note}</small>}
          </div>
        ))}
        {!kot && (
          <>
            <hr />
            <AmountSummary amounts={d} thermal />
            {type === "receipt" && d.payment && (
              <>
                <hr />
                <p>
                  Metode: {paymentMethodLabel(d.payment.method)}
                  <br />
                  Kasir: {d.payment.cashierName}
                  <br />
                  {formatDateTime(d.payment.createdAt)} WIB
                </p>
                {d.payment.tendered !== null && (
                  <>
                    <div className="thermal-total">
                      <span>Tunai</span>
                      <span>{money(d.payment.tendered)}</span>
                    </div>
                    <div className="thermal-total">
                      <span>Kembali</span>
                      <span>{money(d.payment.change)}</span>
                    </div>
                  </>
                )}
              </>
            )}
            {type === "bill" && <p>Dokumen ini bukan bukti pembayaran.</p>}
            <hr />
            <p className="center">{d.outlet.footer}</p>
          </>
        )}
      </article>
    </main>
  );
}
