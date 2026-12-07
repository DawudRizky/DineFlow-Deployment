"use client";
import { accountTypeLabel, accountTypes } from "@dineflow/contracts";
import { Dialog } from "../../components/dialog";
import { Field, ErrorMessage } from "../../components/ui";
export function ResourceEditor({
  name,
  type,
  typeLocked = false,
  busy,
  error,
  onSave,
  onClose,
}: {
  name: string;
  type?: string;
  typeLocked?: boolean;
  busy: boolean;
  error: string;
  onSave: (input: { name: string; type?: string }) => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      label={type ? "Edit akun keuangan" : "Edit kategori"}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <h2>{type ? "Edit akun keuangan" : "Edit kategori"}</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          onSave({
            name: String(f.get("name")),
            ...(type && !typeLocked ? { type: String(f.get("type")) } : {}),
          });
        }}
      >
        <Field label={type ? "Nama akun" : "Nama kategori"}>
          <input name="name" defaultValue={name} required maxLength={100} />
        </Field>
        {type && (
          <Field label="Jenis akun">
            <select name="type" defaultValue={type} disabled={typeLocked}>
              {accountTypes.map((t) => (
                <option key={t} value={t}>
                  {accountTypeLabel(t)}
                </option>
              ))}
            </select>
          </Field>
        )}
        {typeLocked && (
          <p className="muted">
            Jenis akun dikunci karena riwayat transaksi, pemetaan pembayaran,
            atau akun sistem. Perubahan nama tidak mengubah nominal jurnal.
          </p>
        )}
        <ErrorMessage message={error} />
        <div className="inline-form">
          <button
            type="button"
            className="button secondary"
            disabled={busy}
            onClick={onClose}
          >
            Batal
          </button>
          <button className="button" disabled={busy}>
            Simpan perubahan
          </button>
        </div>
      </form>
    </Dialog>
  );
}
