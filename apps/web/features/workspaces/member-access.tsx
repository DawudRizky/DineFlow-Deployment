"use client";
import { useState } from "react";
import {
  accessSettingsSchema,
  type MemberAccessView,
} from "@dineflow/contracts";
import { useAction, useResource } from "../../lib/hooks";
import { api } from "../../lib/api";
import { Empty, ErrorMessage, Loading } from "../../components/ui";
import { AccessFields } from "./access-fields";
type Account = { id: string; name: string; active: boolean };
export function MemberAccess() {
  const [saved, setSaved] = useState(false);
  const data = useResource<{
    members: MemberAccessView[];
    accounts: Account[];
  }>("/workspaces/access", true);
  return (
    <section className="panel">
      <h2>Izin anggota dan akun keuangan</h2>
      <p>
        Pengaturan berlaku hanya di outlet aktif. Pilih anggota untuk membatasi
        izin dari perannya dan akun yang dapat diakses.
      </p>
      <ErrorMessage message={data.error} />
      {saved && (
        <p className="success" role="status">
          Hak akses disimpan.
        </p>
      )}
      {data.loading ? (
        <Loading />
      ) : !data.data?.members.length ? (
        <Empty>Belum ada anggota.</Empty>
      ) : (
        data.data.members.map((m) => (
          <AccessEditor
            key={`${m.id}:${m.revision}:${m.role}`}
            member={m}
            accounts={data.data!.accounts}
            reload={async () => {
              await data.reload();
              setSaved(true);
            }}
          />
        ))
      )}
    </section>
  );
}
function AccessEditor({
  member: m,
  accounts,
  reload,
}: {
  member: MemberAccessView;
  accounts: Account[];
  reload: () => Promise<void>;
}) {
  const [draft, setDraft] = useState({
    revision: m.revision,
    customPermissions: m.customPermissions,
    permissions: m.permissions,
    accountScope: m.accountScope,
    accountIds: m.accountIds,
  });
  const [saved, setSaved] = useState(false);
  const action = useAction(reload);
  if (m.role === "OWNER")
    return (
      <details>
        <summary>{m.user.name} · Owner</summary>
        <p>Owner memiliki akses penuh pada outlet ini.</p>
      </details>
    );
  return (
    <details className="panel">
      <summary>
        {m.user.name} · {m.role} · {m.active ? "Aktif" : "Nonaktif"}
      </summary>
      <p className="muted">{m.user.email}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void action.run(async () => {
            await api(`/workspaces/access/${m.id}`, {
              method: "PATCH",
              body: accessSettingsSchema.parse(draft),
            });
            setSaved(true);
          });
        }}
      >
        <AccessFields
          role={m.role}
          draft={draft}
          accounts={accounts}
          onChange={(update) => {
            setSaved(false);
            setDraft((d) => ({ ...d, ...update(d) }));
          }}
        />
        <p className="muted">
          Menyimpan perubahan mengeluarkan sesi anggota yang sedang menggunakan
          outlet ini. Anggota perlu masuk kembali.
        </p>
        <ErrorMessage message={action.error} />
        {saved && (
          <p className="success" role="status">
            Hak akses disimpan.
          </p>
        )}
        <button className="button" disabled={action.busy}>
          Simpan akses {m.user.name}
        </button>
      </form>
    </details>
  );
}
