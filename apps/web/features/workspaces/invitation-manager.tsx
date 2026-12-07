"use client";
import {
  roles,
  formatDateTime,
  type InvitationView,
} from "@dineflow/contracts";
import { useState, useRef } from "react";
import {
  AccessFields,
  type AccessDraft,
  type AccessAccount,
} from "./access-fields";
import { Dialog } from "../../components/dialog";
import { Empty, Field, ErrorMessage, Loading } from "../../components/ui";
import { mutate } from "../../lib/api";
import { useResource, useAction } from "../../lib/hooks";
export function InvitationManager() {
  const [role, setRole] = useState("VIEWER");
  const [access, setAccess] = useState<AccessDraft>({
    customPermissions: false,
    permissions: [],
    accountScope: "ALL",
    accountIds: [],
  });
  const accessData = useResource<{ accounts: AccessAccount[] }>(
    "/workspaces/access",
  );
  const creation = useRef<{ signature: string; key: string } | null>(null);
  const resource = useResource<InvitationView[]>("/workspaces/invitations");
  const action = useAction(resource.reload);
  const [url, setUrl] = useState("");
  const [revoke, setRevoke] = useState<InvitationView | null>(null);
  const [copied, setCopied] = useState(false);
  return (
    <section className="panel table-scroll">
      <h2>Undangan anggota tim</h2>
      <p>
        Buat tautan untuk email penerima. Undangan berlaku 72 jam dan harus
        disetujui sebelum akses diberikan. Bagikan tautan secara pribadi.
      </p>
      <ErrorMessage message={resource.error || action.error} />
      <form
        className="form-grid"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const body = { email: f.get("email"), role, access };
          const signature = JSON.stringify(body);
          if (!creation.current || creation.current.signature !== signature)
            creation.current = { signature, key: crypto.randomUUID() };
          const key = creation.current.key;
          void action.run(async () => {
            const result = await mutate<{ url: string }>(
              "/workspaces/invitations",
              body,
              key,
            );
            creation.current = null;
            setUrl(result.url);
            setCopied(false);
          });
        }}
      >
        <Field label="Email penerima undangan">
          <input name="email" type="email" required maxLength={200} />
        </Field>
        <Field label="Peran undangan">
          <select
            name="role"
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setAccess({
                customPermissions: false,
                permissions: [],
                accountScope: "ALL",
                accountIds: [],
              });
            }}
          >
            {roles.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </Field>
        {role !== "OWNER" && (
          <AccessFields
            role={role}
            draft={access}
            accounts={accessData.data?.accounts ?? []}
            onChange={setAccess}
          />
        )}
        <button className="button" disabled={action.busy || accessData.loading}>
          Buat undangan
        </button>
      </form>
      {url && (
        <div className="panel">
          <Field label="Tautan undangan">
            <input readOnly value={url} onFocus={(e) => e.target.select()} />
          </Field>
          <button
            className="button secondary"
            onClick={() =>
              void action.run(async () => {
                await navigator.clipboard.writeText(url);
                setCopied(true);
              })
            }
          >
            Salin tautan
          </button>
          {copied && (
            <p className="success" role="status">
              Tautan disalin.
            </p>
          )}
        </div>
      )}
      {resource.loading ? (
        <Loading />
      ) : !resource.data?.length ? (
        <Empty>Belum ada undangan.</Empty>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Email</th>
              <th>Peran</th>
              <th>Batas waktu</th>
              <th>Status</th>
              <th>Tindakan</th>
            </tr>
          </thead>
          <tbody>
            {resource.data.map((inv) => {
              const active =
                !inv.acceptedAt &&
                !inv.revokedAt &&
                new Date(inv.expiresAt) > new Date();
              return (
                <tr key={inv.id}>
                  <td>{inv.email}</td>
                  <td>{inv.role}</td>
                  <td>{formatDateTime(inv.expiresAt)}</td>
                  <td>
                    {inv.acceptedAt
                      ? "Diterima"
                      : inv.revokedAt
                        ? "Dicabut"
                        : active
                          ? "Menunggu"
                          : "Kedaluwarsa"}
                  </td>
                  <td>
                    {active && (
                      <div className="actions">
                        <button
                          className="button secondary"
                          disabled={action.busy}
                          onClick={() =>
                            void action.run(async () => {
                              setUrl(
                                (
                                  await mutate<{ url: string }>(
                                    `/workspaces/invitations/${inv.id}/link`,
                                  )
                                ).url,
                              );
                              setCopied(false);
                            })
                          }
                        >
                          Lihat tautan
                        </button>
                        <button
                          className="button secondary"
                          disabled={action.busy}
                          onClick={() => setRevoke(inv)}
                        >
                          Cabut undangan
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {revoke && (
        <Dialog
          label="Cabut undangan"
          onClose={() => {
            if (!action.busy) setRevoke(null);
          }}
        >
          <h2>Cabut undangan?</h2>
          <p>Tautan untuk {revoke.email} tidak dapat dipakai lagi.</p>
          <button
            className="button secondary"
            disabled={action.busy}
            onClick={() => setRevoke(null)}
          >
            Batal
          </button>
          <button
            className="button"
            disabled={action.busy}
            onClick={() =>
              void action.run(async () => {
                await mutate(`/workspaces/invitations/${revoke.id}/revoke`);
                setUrl("");
                setRevoke(null);
              })
            }
          >
            Konfirmasi pencabutan
          </button>
        </Dialog>
      )}
    </section>
  );
}
