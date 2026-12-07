"use client";
import {
  businessDate,
  classificationLabels,
  classifications,
  money,
  transactionSchema,
  type FinancialAccountView,
  type FinancialInput,
} from "@dineflow/contracts";
import { useState } from "react";
import { Dialog } from "../../components/dialog";
import { ErrorMessage, Field } from "../../components/ui";
import { mutate } from "../../lib/api";
import { useAction } from "../../lib/hooks";
export function TransactionForm({
  accounts,
  categories,
  onSaved,
  transfer = false,
  permissions,
}: {
  accounts: FinancialAccountView[];
  categories: { id: string; name: string }[];
  onSaved: () => Promise<void>;
  transfer?: boolean;
  permissions?: import("@dineflow/contracts").Permission[];
}) {
  const permitted = classifications
    .filter(
      (c) =>
        !permissions ||
        permissions.includes(
          c === "TRANSFER"
            ? "transaction.transfer"
            : c === "SETTLEMENT"
              ? "settlement.manage"
              : "transaction.create",
        ),
    )
    .filter((c) =>
      transfer
        ? ["TRANSFER", "SETTLEMENT"].includes(c)
        : !["TRANSFER", "SETTLEMENT"].includes(c),
    );
  const action = useAction(onSaved);
  const [review, setReview] = useState<{
    input: FinancialInput;
    key: string;
  } | null>(null);
  const [validation, setValidation] = useState("");
  const [classification, setClassification] = useState<
    FinancialInput["classification"]
  >(permitted.includes("INCOME") ? "INCOME" : permitted[0]);
  const [success, setSuccess] = useState(false);
  const moving = ["TRANSFER", "SETTLEMENT"].includes(classification);
  return (
    <section className="panel">
      <h2>{transfer ? "Pindahkan dana antar akun" : "Catat transaksi"}</h2>
      {success && (
        <p className="success" role="status">
          Transaksi berhasil dibukukan.
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setSuccess(false);
          const f = new FormData(e.currentTarget);
          const date = String(f.get("date"));
          const result = transactionSchema.safeParse({
            classification,
            accountId: f.get("accountId"),
            targetAccountId: moving ? f.get("targetAccountId") : undefined,
            amount: Number(f.get("amount")),
            fee: classification === "SETTLEMENT" ? Number(f.get("fee")) : 0,
            categoryId: f.get("categoryId") || undefined,
            effectiveAt:
              date === businessDate()
                ? new Date().toISOString()
                : new Date(`${date}T23:59:59.999+07:00`).toISOString(),
            description: f.get("description"),
            reference: f.get("reference"),
          });
          if (!result.success) {
            setValidation(result.error.issues.map((i) => i.message).join(". "));
            return;
          }
          setValidation("");
          setReview({ input: result.data, key: crypto.randomUUID() });
        }}
      >
        <div className="form-grid">
          <Field label="Jenis transaksi">
            <select
              value={classification}
              onChange={(e) =>
                setClassification(
                  e.target.value as FinancialInput["classification"],
                )
              }
            >
              {permitted
                .filter((c) =>
                  transfer
                    ? ["TRANSFER", "SETTLEMENT"].includes(c)
                    : !["TRANSFER", "SETTLEMENT"].includes(c),
                )
                .map((c) => (
                  <option key={c} value={c}>
                    {classificationLabels[c]}
                  </option>
                ))}
            </select>
          </Field>
          <Field label={moving ? "Akun asal" : "Akun keuangan"}>
            <select name="accountId" required defaultValue="">
              <option value="" disabled>
                Pilih akun
              </option>
              {accounts
                .filter((a) => a.active)
                .map((a) => (
                  <option value={a.id} key={a.id}>
                    {a.name} / {money(a.balance)}
                  </option>
                ))}
            </select>
          </Field>
          {moving && (
            <Field label="Akun tujuan">
              <select name="targetAccountId" required defaultValue="">
                <option value="" disabled>
                  Pilih tujuan
                </option>
                {accounts
                  .filter((a) => a.active)
                  .map((a) => (
                    <option value={a.id} key={a.id}>
                      {a.name}
                    </option>
                  ))}
              </select>
            </Field>
          )}
          <Field label="Nominal (Rp)">
            <input
              name="amount"
              type="number"
              min="1"
              max="2000000000"
              step="1"
              required
            />
          </Field>
          {classification === "SETTLEMENT" && (
            <Field label="Biaya pencairan (Rp)">
              <input
                name="fee"
                type="number"
                min="0"
                max="2000000000"
                step="1"
                defaultValue="0"
                required
              />
            </Field>
          )}
          <Field label="Tanggal efektif (WIB)">
            <input
              name="date"
              type="date"
              defaultValue={businessDate()}
              max={businessDate()}
              required
            />
          </Field>
          <Field label="Kategori (opsional)">
            <select name="categoryId">
              <option value="">Tanpa kategori</option>
              {categories.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Nomor referensi (opsional)">
            <input name="reference" maxLength={100} />
          </Field>
          <Field label="Keterangan">
            <input name="description" maxLength={500} required />
          </Field>
        </div>
        <ErrorMessage message={validation} />
        <button
          className="button"
          disabled={action.busy || !accounts.some((a) => a.active)}
        >
          Tinjau transaksi
        </button>
      </form>
      <p className="muted">
        Saldo awal hanya untuk akun tanpa transaksi. Dana QRIS dicatat sebagai
        dana tertunda; pencairan tidak menambah penjualan.
      </p>
      {review && (
        <Dialog
          label="Konfirmasi pembukuan"
          onClose={() => {
            if (!action.busy) setReview(null);
          }}
        >
          <h2>Konfirmasi transaksi</h2>
          <p>
            {classificationLabels[review.input.classification]} /{" "}
            {review.input.description}
          </p>
          <h2>{money(review.input.amount)}</h2>
          <p>
            {accounts.find((a) => a.id === review.input.accountId)?.name}
            {review.input.targetAccountId
              ? ` ke ${accounts.find((a) => a.id === review.input.targetAccountId)?.name}`
              : ""}
          </p>
          {review.input.fee > 0 && <p>Biaya: {money(review.input.fee)}</p>}
          <p>Setelah dibukukan, koreksi memerlukan pembalikan dengan alasan.</p>
          <ErrorMessage message={action.error} />
          <div className="inline-form">
            <button
              className="button secondary"
              disabled={action.busy}
              onClick={() => setReview(null)}
            >
              Kembali
            </button>
            <button
              className="button"
              disabled={action.busy}
              onClick={() =>
                void action.run(async () => {
                  await mutate(
                    "/finance/transactions",
                    review.input,
                    review.key,
                  );
                  setReview(null);
                  setSuccess(true);
                })
              }
            >
              {action.busy ? "Membukukan..." : "Konfirmasi & bukukan"}
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
