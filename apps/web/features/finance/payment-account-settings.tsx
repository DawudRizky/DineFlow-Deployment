"use client";
import {
  accountTypeLabel,
  paymentAccountTypes,
  paymentMethodLabel,
  type FinancialAccountView,
  type PaymentAccountConfig,
} from "@dineflow/contracts";
import { useState } from "react";
import { Dialog } from "../../components/dialog";
import { ErrorMessage, Field, Loading } from "../../components/ui";
import { mutate } from "../../lib/api";
import { useAction, useResource } from "../../lib/hooks";
export function PaymentAccountSettings({
  accounts,
  writable,
  onSaved,
}: {
  accounts: FinancialAccountView[];
  writable: boolean;
  onSaved: () => Promise<void>;
}) {
  const resource = useResource<PaymentAccountConfig[]>(
    "/finance/payment-accounts",
    true,
  );
  const action = useAction(async () => {
    await resource.reload();
    await onSaved();
  });
  const [review, setReview] = useState<{
    method: PaymentAccountConfig["method"];
    accountId: string | null;
    key: string;
  } | null>(null);
  const [success, setSuccess] = useState("");
  return (
    <section className="panel">
      <h2>Akun penerimaan pembayaran POS</h2>
      <p>
        Pilih tujuan pencatatan pembayaran berikutnya. Jurnal pembayaran yang
        sudah tercatat tetap memakai akun semula.
      </p>
      <p className="muted">
        QRIS dan kartu harus masuk ke dana tertunda sampai pencairan
        dikonfirmasi. Transfer manual boleh masuk ke rekening, dompet digital,
        atau dana tertunda setelah kasir memverifikasi penerimaannya.
      </p>
      <ErrorMessage message={resource.error || (!review ? action.error : "")} />
      {success && (
        <p className="success" role="status">
          {success}
        </p>
      )}
      {resource.loading ? (
        <Loading />
      ) : (
        resource.data?.map((m) => (
          <form
            className="payment-account-row"
            key={`${m.method}:${m.accountId}`}
            onSubmit={(e) => {
              e.preventDefault();
              const selected = String(
                new FormData(e.currentTarget).get("accountId"),
              );
              setSuccess("");
              setReview({
                method: m.method,
                accountId: selected || null,
                key: crypto.randomUUID(),
              });
            }}
          >
            <Field label={`Akun ${paymentMethodLabel(m.method)}`}>
              <select
                name="accountId"
                defaultValue={m.accountId ?? ""}
                disabled={!writable || action.busy}
              >
                <option value="">Otomatis / akun sistem</option>
                {accounts
                  .filter(
                    (a) =>
                      a.active &&
                      paymentAccountTypes(m.method).includes(a.type),
                  )
                  .map((a) => (
                    <option value={a.id} key={a.id}>
                      {a.name} ({accountTypeLabel(a.type)})
                    </option>
                  ))}
              </select>
            </Field>
            <div>
              <small>Tujuan saat ini: {m.accountName}</small>
              <p className="muted">
                {m.enabled
                  ? "Metode aktif"
                  : "Metode belum diaktifkan pada pengaturan outlet"}
              </p>
            </div>
            {writable && (
              <button className="button secondary" disabled={action.busy}>
                Tinjau pemetaan
              </button>
            )}
          </form>
        ))
      )}
      {review && (
        <Dialog
          label="Konfirmasi pemetaan pembayaran"
          onClose={() => {
            if (!action.busy) setReview(null);
          }}
        >
          <h2>Ubah akun pembayaran?</h2>
          <p>
            {paymentMethodLabel(review.method)} akan dicatat ke{" "}
            {review.accountId
              ? accounts.find((a) => a.id === review.accountId)?.name
              : "akun sistem otomatis"}{" "}
            untuk pembayaran berikutnya. Perubahan ini tidak memindahkan saldo
            lama.
          </p>
          <ErrorMessage message={action.error} />
          <div className="inline-form">
            <button
              className="button secondary"
              disabled={action.busy}
              onClick={() => setReview(null)}
            >
              Batal
            </button>
            <button
              className="button"
              disabled={action.busy}
              onClick={() =>
                void action.run(async () => {
                  await mutate(
                    "/finance/payment-accounts",
                    { method: review.method, accountId: review.accountId },
                    review.key,
                  );
                  setReview(null);
                  setSuccess("Pemetaan pembayaran disimpan.");
                })
              }
            >
              Konfirmasi pemetaan
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
