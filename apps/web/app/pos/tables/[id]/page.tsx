"use client";
import { printDocumentUrl } from "../../../../lib/routes";
import {
  locationLabel,
  canHandOverTakeaway,
  paymentLimits,
  joinCodeHours,
  reasonTextSchema,
  isNonVoidBill,
  Catalog,
  OrderStatus,
  Session,
  fulfillmentActions,
  isActiveSession,
  isVoidedOrder,
  money,
  nextFulfillment,
  paymentMethodLabel,
  reasonLimits,
  hasPermission,
  type StaffIdentity,
} from "@dineflow/contracts";
import Link from "next/link";
import { use, useState } from "react";
import { AmountSummary } from "../../../../components/amount-summary";
import { LineItems } from "../../../../components/line-items";
import { OrderDocuments } from "../../../../components/order-documents";
import { Badge, ErrorMessage, Field, Loading } from "../../../../components/ui";
import { CatalogOrder } from "../../../../features/ordering/catalog-order";
import { changeOrderStatus } from "../../../../features/pos/order-commands";
import { mutate } from "../../../../lib/api";
import { useAction, useResource } from "../../../../lib/hooks";
export default function TableSession({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const user = useResource<StaffIdentity>("/auth/me");
  const r = useResource<Session>(`/pos/sessions/${id}`, true);
  const cat = useResource<Catalog>("/pos/catalog");
  const a = useAction(r.reload);
  const [joinCode, setJoinCode] = useState("");
  const [manual, setManual] = useState<boolean | null>(null);
  const [reason, setReason] = useState("");
  const [method, setMethod] = useState("CASH");
  const [tendered, setTendered] = useState("");
  const [verified, setVerified] = useState(false);
  const [reference, setReference] = useState("");
  const [paymentKey, setPaymentKey] = useState<string | null>(null);
  if (r.loading) return <Loading />;
  if (!r.data) return <ErrorMessage message={r.error} />;
  const s = r.data;
  const showMenu = manual ?? !s.table;
  const bill = s.bills.find(isNonVoidBill);
  const status = async (orderId: string, target: OrderStatus) => {
    await a.run(() => changeOrderStatus(orderId, target, reason));
  };
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">TRANSAKSI</span>
          <h1>{locationLabel(s.table)}</h1>
          <p>
            <Badge status={s.status} />
          </p>
        </div>
        <div className="actions">
          <Link href="/pos/tables" className="button secondary">
            Meja (opsional)
          </Link>
          {s.status === "OPEN" && (
            <button className="button" onClick={() => setManual(!showMenu)}>
              {showMenu ? "Tutup menu" : "Tambah pesanan"}
            </button>
          )}
        </div>
      </div>
      <ErrorMessage message={r.error || a.error} />
      {s.status === "OPEN" &&
        s.table &&
        cat.data?.outlet.convenienceMode === false && (
          <div className="actions">
            <button
              className="button secondary"
              disabled={a.busy}
              onClick={() =>
                void a.run(async () => {
                  setJoinCode(
                    (
                      await mutate<{ code: string }>(
                        `/pos/sessions/${id}/join-code`,
                      )
                    ).code,
                  );
                })
              }
            >
              Buat kode masuk baru
            </button>
            {joinCode && (
              <p className="success">
                Kode meja: <strong className="join-code">{joinCode}</strong> ?{" "}
                {joinCodeHours}
                jam
              </p>
            )}
          </div>
        )}
      {showMenu && cat.data && (
        <section className="panel">
          <CatalogOrder
            catalog={cat.data}
            fulfillmentLabel={locationLabel(s.table)}
            scope={`staff:${id}`}
            sessionId={id}
            staff
            onOrdered={() => {
              setManual(false);
              void r.reload();
            }}
          />
        </section>
      )}
      <div className="session-columns">
        <section>
          <h2>{s.table ? "Pesanan meja" : "Pesanan"}</h2>
          {s.orders.map((o) => (
            <article className="panel" key={o.id}>
              <div className="section-heading">
                <strong>{o.number}</strong>
                <Badge status={o.status} />
              </div>
              <LineItems lines={o.lines} />
              <div className="actions">
                {o.status === "PENDING" && (
                  <>
                    <button
                      className="button"
                      disabled={a.busy}
                      onClick={() => void status(o.id, "ACCEPTED")}
                    >
                      Terima
                    </button>
                    <button
                      className="button secondary"
                      disabled={
                        a.busy || !reasonTextSchema.safeParse(reason).success
                      }
                      onClick={() => void status(o.id, "REJECTED")}
                    >
                      Tolak dengan alasan
                    </button>
                  </>
                )}
                {!s.table &&
                  canHandOverTakeaway(o.status, bill?.status === "PAID") && (
                    <button
                      className="button"
                      disabled={a.busy}
                      onClick={() => void status(o.id, "SERVED")}
                    >
                      Serahkan pesanan
                    </button>
                  )}
                {o.status !== "PENDING" &&
                  nextFulfillment[o.status] &&
                  !(
                    !s.table &&
                    canHandOverTakeaway(o.status, bill?.status === "PAID")
                  ) && (
                    <button
                      className="button"
                      disabled={a.busy}
                      onClick={() =>
                        void status(o.id, nextFulfillment[o.status]!)
                      }
                    >
                      {fulfillmentActions[nextFulfillment[o.status]!]}
                    </button>
                  )}
                <OrderDocuments order={o} />
                {!bill && !isVoidedOrder(o.status) && (
                  <button
                    className="text-button danger-text"
                    disabled={
                      a.busy || !reasonTextSchema.safeParse(reason).success
                    }
                    onClick={() => void status(o.id, "CANCELLED")}
                  >
                    Batalkan (owner)
                  </button>
                )}
              </div>
            </article>
          ))}
        </section>
        <aside>
          <section className="panel">
            <h2>Tagihan</h2>
            {bill ? (
              <>
                <div className="section-heading">
                  <span>
                    {bill.number} · v{bill.version}
                  </span>
                  <Badge status={bill.status} />
                </div>
                <AmountSummary amounts={bill} />
                <div className="actions">
                  <Link
                    className="button secondary"
                    href={printDocumentUrl("bill", bill.id)}
                    target="_blank"
                  >
                    Cetak tagihan
                  </Link>
                  {bill.status === "PAID" && (
                    <Link
                      className="button"
                      href={printDocumentUrl("receipt", bill.id)}
                      target="_blank"
                    >
                      Cetak struk lunas
                    </Link>
                  )}
                </div>
                {bill.status === "ISSUED" &&
                  hasPermission(user.data, "pos.pay") && (
                    <>
                      <hr />
                      <h3>Terima pembayaran</h3>
                      <Field label="Metode">
                        <select
                          value={method}
                          onChange={(e) => {
                            setMethod(e.target.value);
                            setPaymentKey(null);
                          }}
                        >
                          {cat.data?.outlet.paymentMethods.map((m) => (
                            <option key={m} value={m}>
                              {paymentMethodLabel(m)}
                            </option>
                          ))}
                        </select>
                      </Field>
                      {method === "CASH" ? (
                        <Field label="Uang diterima (Rp)">
                          <input
                            type="number"
                            min={bill.total}
                            value={tendered}
                            onChange={(e) => {
                              setTendered(e.target.value);
                              setPaymentKey(null);
                            }}
                          />
                        </Field>
                      ) : (
                        <>
                          <label className="option">
                            <input
                              type="checkbox"
                              checked={verified}
                              onChange={(e) => {
                                setVerified(e.target.checked);
                                setPaymentKey(null);
                              }}
                            />{" "}
                            Saya sudah mengecek dana di aplikasi
                            merchant/terminal.
                          </label>
                          <Field label="Referensi (opsional)">
                            <input
                              value={reference}
                              maxLength={paymentLimits.reference}
                              onChange={(e) => {
                                setReference(e.target.value);
                                setPaymentKey(null);
                              }}
                            />
                          </Field>
                        </>
                      )}
                      <button
                        className="button wide"
                        disabled={
                          a.busy ||
                          (method === "CASH"
                            ? Number(tendered) < bill.total
                            : !verified)
                        }
                        onClick={() => {
                          const key = paymentKey ?? crypto.randomUUID();
                          setPaymentKey(key);
                          void a.run(() =>
                            mutate(
                              `/pos/bills/${bill.id}/payments`,
                              {
                                method,
                                ...(method === "CASH"
                                  ? { tendered: Number(tendered) }
                                  : { verified, reference }),
                              },
                              key,
                            ),
                          );
                        }}
                      >
                        Konfirmasi pembayaran
                      </button>
                      <button
                        className="text-button"
                        disabled={
                          a.busy || !reasonTextSchema.safeParse(reason).success
                        }
                        onClick={() =>
                          void a.run(() =>
                            mutate(`/pos/bills/${bill.id}/void`, { reason }),
                          )
                        }
                      >
                        Batalkan tagihan & buka pemesanan
                      </button>
                    </>
                  )}
                {bill.payment && (
                  <p className="success">
                    Lunas melalui {paymentMethodLabel(bill.payment.method)}.
                    Kembalian {money(bill.payment.change)}.
                  </p>
                )}
              </>
            ) : (
              <>
                <p className="muted">
                  Tagihan menggabungkan seluruh pesanan yang diterima. Pesanan
                  menunggu harus ditangani terlebih dahulu.
                </p>
                <button
                  className="button wide"
                  disabled={
                    a.busy ||
                    s.status !== "OPEN" ||
                    !s.orders.length ||
                    s.orders.some((o) => o.status === "PENDING")
                  }
                  onClick={() =>
                    void a.run(() => mutate(`/pos/sessions/${id}/bills`))
                  }
                >
                  Terbitkan tagihan
                </button>
              </>
            )}
          </section>
          <section className="panel">
            <h3>Kontrol transaksi</h3>
            <Field label="Alasan tindakan (jika diperlukan)">
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={reasonLimits.max}
                placeholder="Untuk penolakan, pembatalan, atau penutupan khusus"
              />
            </Field>
            <button
              className="button secondary wide"
              disabled={a.busy || !isActiveSession(s.status)}
              onClick={() =>
                void a.run(() =>
                  mutate(`/pos/sessions/${id}/close`, reason ? { reason } : {}),
                )
              }
            >
              {s.table ? "Tutup sesi meja" : "Tutup transaksi"}
            </button>
            <small className="muted">
              {s.table
                ? "Meja dilepas setelah lunas dan semua makanan disajikan. Owner dapat menutup dengan alasan khusus."
                : "Setelah lunas, tekan Serahkan pesanan. Transaksi selesai otomatis ketika seluruh pesanan diserahkan."}
            </small>
          </section>
        </aside>
      </div>
    </>
  );
}
