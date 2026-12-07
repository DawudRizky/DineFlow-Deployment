"use client";
import {
  apiPath,
  evidencePolicy,
  hasPermission,
  type EvidenceView,
  type StaffIdentity,
} from "@dineflow/contracts";
import { ImageUploadField } from "../../components/image-upload-field";
import { api } from "../../lib/api";
import { useAction, useResource } from "../../lib/hooks";
import { Empty, ErrorMessage, Loading } from "../../components/ui";
export function EvidencePanel({ journalId }: { journalId: string }) {
  const user = useResource<StaffIdentity>("/auth/me");
  const allowed = hasPermission(user.data, "attachment.read");
  const files = useResource<EvidenceView[]>(
    allowed ? `/finance/transactions/${journalId}/attachments` : null,
  );
  const action = useAction(files.reload);
  return (
    <section>
      <h3>Bukti transaksi privat</h3>
      <p>
        Hanya pengguna yang berizin pada seluruh akun jurnal ini yang dapat
        mengunduh bukti. Bukti tersimpan sebagai riwayat dan tidak dapat
        dihapus.
      </p>
      <ErrorMessage message={user.error || files.error || action.error} />
      {user.loading || files.loading ? (
        <Loading />
      ) : !allowed ? (
        <Empty>Izin bukti transaksi tidak tersedia.</Empty>
      ) : (
        <>
          {!files.data?.length ? (
            <Empty>Belum ada bukti transaksi.</Empty>
          ) : (
            <ul>
              {files.data.map((f) => (
                <li key={f.id}>
                  <a href={apiPath(`/finance/attachments/${f.id}/download`)}>
                    {f.filename}
                  </a>{" "}
                  <small>({Math.ceil(f.bytes / 1024)} KiB, PNG)</small>
                </li>
              ))}
            </ul>
          )}
          {hasPermission(user.data, "attachment.create") &&
            (files.data?.length ?? 0) < evidencePolicy.maxPerJournal && (
              <div>
                <ImageUploadField
                  label="Unggah bukti privat (PNG, JPEG, WebP)"
                  disabled={action.busy}
                  run={action.run}
                  onUploaded={() => undefined}
                  upload={async (file) => {
                    const form = new FormData();
                    form.set("file", file);
                    return (
                      await api<{ id: string }>(
                        `/finance/transactions/${journalId}/attachments`,
                        { method: "POST", body: form },
                      )
                    ).id;
                  }}
                />
                <p className="muted">
                  PNG, JPEG, atau WebP maksimal 5 MiB / 20 megapiksel. Maksimal
                  lima bukti per jurnal. PDF belum didukung.
                </p>
              </div>
            )}
        </>
      )}
    </section>
  );
}
