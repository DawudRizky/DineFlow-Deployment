"use client";
import { type FinanceCategoryView } from "@dineflow/contracts";
import { useState } from "react";
import { Dialog } from "../../components/dialog";
import { Empty, ErrorMessage, Field, Loading } from "../../components/ui";
import { api, mutate } from "../../lib/api";
import { useAction, useResource } from "../../lib/hooks";
import { ResourceEditor } from "./resource-editor";
export function CategoryManagement({
  writable,
  onSaved,
}: {
  writable: boolean;
  onSaved: () => Promise<void>;
}) {
  const resource = useResource<FinanceCategoryView[]>(
    "/finance/categories?includeArchived=true",
    true,
  );
  const action = useAction(async () => {
    await resource.reload();
    await onSaved();
  });
  const [editing, setEditing] = useState<FinanceCategoryView | null>(null);
  const [status, setStatus] = useState<FinanceCategoryView | null>(null);
  const [success, setSuccess] = useState("");
  return (
    <section className="panel table-scroll">
      <h2>Kategori milik outlet</h2>
      <ErrorMessage
        message={resource.error || (!editing && !status ? action.error : "")}
      />
      {success && (
        <p className="success" role="status">
          {success}
        </p>
      )}
      {resource.loading ? (
        <Loading />
      ) : !resource.data?.length ? (
        <Empty>Belum ada kategori. Buat sesuai kebutuhan usaha.</Empty>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Kategori</th>
              <th>Status</th>
              {writable && <th>Tindakan</th>}
            </tr>
          </thead>
          <tbody>
            {resource.data.map((c) => (
              <tr key={c.id}>
                <td>{c.name}</td>
                <td>{c.active ? "Aktif" : "Diarsipkan"}</td>
                {writable && (
                  <td>
                    <div className="actions">
                      <button
                        className="button secondary"
                        disabled={action.busy}
                        onClick={() => setEditing(c)}
                      >
                        Edit kategori
                      </button>
                      <button
                        className="button secondary"
                        disabled={action.busy}
                        onClick={() => setStatus(c)}
                      >
                        {c.active ? "Arsipkan" : "Aktifkan kembali"}
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {writable && (
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            void action.run(async () => {
              await mutate("/finance/categories", {
                name: new FormData(form).get("name"),
              });
              form.reset();
              setSuccess("Kategori ditambahkan.");
            });
          }}
        >
          <Field label="Nama kategori">
            <input name="name" required maxLength={100} />
          </Field>
          <button className="button" disabled={action.busy}>
            Tambah kategori
          </button>
        </form>
      )}
      {editing && (
        <ResourceEditor
          name={editing.name}
          busy={action.busy}
          error={action.error}
          onClose={() => setEditing(null)}
          onSave={(input) =>
            void action.run(async () => {
              await api(`/finance/categories/${editing.id}`, {
                method: "PATCH",
                body: input,
              });
              setEditing(null);
              setSuccess("Kategori diperbarui.");
            })
          }
        />
      )}
      {status && (
        <Dialog
          label={status.active ? "Arsipkan kategori" : "Aktifkan kategori"}
          onClose={() => {
            if (!action.busy) setStatus(null);
          }}
        >
          <h2>
            {status.active
              ? "Arsipkan kategori?"
              : "Aktifkan kembali kategori?"}
          </h2>
          <p>
            {status.name}. Riwayat jurnal tetap tersimpan. Kategori yang
            diarsipkan tidak tersedia untuk transaksi baru.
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
                  await api(`/finance/categories/${status.id}/status`, {
                    method: "PATCH",
                    body: { active: !status.active },
                  });
                  setSuccess(
                    status.active
                      ? "Kategori diarsipkan."
                      : "Kategori diaktifkan kembali.",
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
    </section>
  );
}
