"use client";
import {
  accountTypeLabel,
  accountTypes,
  money,
  type FinancialAccountView,
} from "@dineflow/contracts";
import { useState } from "react";
import { Dialog } from "../../components/dialog";
import { Empty, ErrorMessage, Field } from "../../components/ui";
import { api, mutate } from "../../lib/api";
import { useAction } from "../../lib/hooks";
import { ResourceEditor } from "./resource-editor";
export function AccountManagement({
  accounts,
  writable,
  allowCreate,
  onSaved,
}: {
  accounts: FinancialAccountView[];
  writable: boolean;
  allowCreate: boolean;
  onSaved: () => Promise<void>;
}) {
  const action = useAction(onSaved);
  const [success, setSuccess] = useState("");
  const [editing, setEditing] = useState<FinancialAccountView | null>(null);
  const [status, setStatus] = useState<FinancialAccountView | null>(null);
  return (
    <>
      <ErrorMessage message={!editing && !status ? action.error : ""} />
      {success && (
        <p className="success" role="status">
          {success}
        </p>
      )}
      <section className="panel table-scroll">
        <h2>Saldo akun</h2>
        {!accounts.length ? (
          <Empty>Mulai dengan menambahkan akun kas atau rekening bank.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Akun</th>
                <th>Jenis</th>
                <th>Saldo akhir periode</th>
                <th>Status</th>
                {writable && <th>Tindakan</th>}
              </tr>
            </thead>
            <tbody>
              {accounts.map((a) => (
                <tr key={a.id}>
                  <td>{a.name}</td>
                  <td>{accountTypeLabel(a.type)}</td>
                  <td>{money(a.balance)}</td>
                  <td>{a.active ? "Aktif" : "Diarsipkan"}</td>
                  {writable && (
                    <td>
                      <div className="actions">
                        <button
                          className="button secondary"
                          disabled={action.busy}
                          onClick={() => {
                            setSuccess("");
                            setEditing(a);
                          }}
                        >
                          Edit akun
                        </button>
                        {!a.systemKey && (
                          <button
                            className="button secondary"
                            disabled={action.busy}
                            onClick={() => {
                              setSuccess("");
                              setStatus(a);
                            }}
                          >
                            {a.active ? "Arsipkan" : "Aktifkan kembali"}
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      {allowCreate && (
        <section className="panel">
          <h2>Tambah akun keuangan</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const f = new FormData(form);
              void action.run(async () => {
                await mutate("/finance/accounts", {
                  name: f.get("name"),
                  type: f.get("type"),
                });
                form.reset();
                setSuccess(
                  "Akun berhasil ditambahkan. Catat saldo awal melalui transaksi.",
                );
              });
            }}
          >
            <div className="form-grid">
              <Field label="Nama akun">
                <input name="name" required maxLength={100} />
              </Field>
              <Field label="Jenis akun">
                <select name="type">
                  {accountTypes.map((t) => (
                    <option key={t} value={t}>
                      {accountTypeLabel(t)}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <button className="button" disabled={action.busy}>
              Tambah akun
            </button>
          </form>
        </section>
      )}
      {editing && (
        <ResourceEditor
          name={editing.name}
          type={editing.type}
          typeLocked={
            editing.hasEntries || editing.hasMappings || !!editing.systemKey
          }
          busy={action.busy}
          error={action.error}
          onClose={() => setEditing(null)}
          onSave={(input) =>
            void action.run(async () => {
              await api(`/finance/accounts/${editing.id}`, {
                method: "PATCH",
                body: input,
              });
              setEditing(null);
              setSuccess("Akun berhasil diperbarui.");
            })
          }
        />
      )}
      {status && (
        <Dialog
          label={status.active ? "Arsipkan akun" : "Aktifkan akun"}
          onClose={() => {
            if (!action.busy) setStatus(null);
          }}
        >
          <h2>{status.active ? "Arsipkan akun?" : "Aktifkan kembali akun?"}</h2>
          <p>
            {status.name}. Riwayat transaksi tetap tersimpan. Arsip hanya
            diperbolehkan jika saldo terkini nol dan akun tidak lagi dipakai
            untuk pemetaan pembayaran.
          </p>
          <ErrorMessage message={action.error} />
          <div className="inline-form">
            <button
              className="button secondary"
              disabled={action.busy}
              onClick={() => setStatus(null)}
            >
              Batal
            </button>
            <button
              className="button"
              disabled={action.busy}
              onClick={() =>
                void action.run(async () => {
                  await api(`/finance/accounts/${status.id}/status`, {
                    method: "PATCH",
                    body: { active: !status.active },
                  });
                  setSuccess(
                    status.active
                      ? "Akun diarsipkan."
                      : "Akun diaktifkan kembali.",
                  );
                  setStatus(null);
                })
              }
            >
              Konfirmasi
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
