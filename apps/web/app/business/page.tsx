"use client";
import {
  brandingSchema,
  moduleLabels,
  moduleNames,
  toggleBusinessModule,
  roles,
  storefrontEnabled,
  type Branding,
  type StaffIdentity,
} from "@dineflow/contracts";
import { useState, useEffect } from "react";
import Link from "next/link";
import { InvitationManager } from "../../features/workspaces/invitation-manager";
import { MemberAccess } from "../../features/workspaces/member-access";
import { StaffShell } from "../../components/staff-shell";
import { ImageUploadField } from "../../components/image-upload-field";
import { Empty, ErrorMessage, Field, Loading } from "../../components/ui";
import { api, mutate } from "../../lib/api";
import { useAction, useResource } from "../../lib/hooks";
export default function Page() {
  const user = useResource<StaffIdentity>("/auth/me");
  const [draft, setDraft] = useState<Branding | null>(null);
  const [saved, setSaved] = useState(false);
  const members = useResource<
    {
      id: string;
      role: string;
      active: boolean;
      user: { name: string; email: string };
    }[]
  >(user.data?.role === "OWNER" ? "/workspaces/members" : null);
  const action = useAction(members.reload);
  useEffect(() => {
    if (user.data?.organization)
      setDraft(brandingSchema.strip().parse(user.data.organization));
  }, [user.data]);
  return (
    <StaffShell>
      {user.loading ? (
        <Loading />
      ) : user.data?.role !== "OWNER" ? (
        <Empty>
          Hanya owner yang dapat mengubah identitas dan akses bisnis.
        </Empty>
      ) : (
        draft && (
          <>
            <div className="page-heading">
              <div>
                <span className="eyebrow">PENGATURAN BISNIS</span>
                <h1>Identitas usaha Anda</h1>
                <p>
                  Branding dan modul berlaku untuk seluruh cabang bisnis ini.
                </p>
              </div>
            </div>
            <ErrorMessage
              message={user.error || members.error || action.error}
            />
            {saved && <p className="success">Pengaturan disimpan.</p>}
            <section className="panel">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void action.run(async () => {
                    await api("/workspaces/settings", {
                      method: "PATCH",
                      body: brandingSchema.parse(draft),
                    });
                    setSaved(true);
                    window.location.reload();
                  });
                }}
              >
                <div className="form-grid">
                  {(
                    [
                      { key: "name", label: "Nama bisnis", max: 100 },
                      { key: "tagline", label: "Slogan", max: 180 },
                      { key: "description", label: "Deskripsi", max: 1000 },
                      { key: "businessType", label: "Jenis bisnis", max: 50 },
                    ] as const
                  ).map((f) => (
                    <Field key={f.key} label={f.label}>
                      <input
                        required={f.key === "name" || f.key === "businessType"}
                        value={draft[f.key]}
                        maxLength={f.max}
                        onChange={(e) =>
                          setDraft({ ...draft, [f.key]: e.target.value })
                        }
                      />
                    </Field>
                  ))}
                  <Field label="Warna utama">
                    <input
                      type="color"
                      value={draft.primaryColor}
                      onChange={(e) =>
                        setDraft({ ...draft, primaryColor: e.target.value })
                      }
                    />
                  </Field>
                  <Field label="Warna pendamping">
                    <input
                      type="color"
                      value={draft.secondaryColor}
                      onChange={(e) =>
                        setDraft({ ...draft, secondaryColor: e.target.value })
                      }
                    />
                  </Field>
                </div>
                <ImageUploadField
                  label="Unggah logo bisnis"
                  disabled={action.busy}
                  run={action.run}
                  onUploaded={(logoKey) =>
                    setDraft((d) => (d ? { ...d, logoKey } : d))
                  }
                />
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => setDraft({ ...draft, logoKey: null })}
                >
                  Hapus logo
                </button>
                <ImageUploadField
                  label="Unggah gambar sampul"
                  disabled={action.busy}
                  run={action.run}
                  onUploaded={(coverKey) =>
                    setDraft((d) => (d ? { ...d, coverKey } : d))
                  }
                />
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => setDraft({ ...draft, coverKey: null })}
                >
                  Hapus sampul
                </button>
                <fieldset>
                  <legend>Modul operasional (opsional)</legend>
                  <p className="muted">
                    Cashflow, akun keuangan, dan akses selalu aktif. QR, meja,
                    serta dapur memerlukan POS. Menonaktifkan modul
                    mempertahankan riwayatnya.
                  </p>
                  {moduleNames.map((m) => (
                    <label className="option" key={m}>
                      <input
                        type="checkbox"
                        checked={draft.modules.includes(m)}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            modules: toggleBusinessModule(draft.modules, m, e.target.checked),
                          })
                        }
                      />
                      {moduleLabels[m]}
                    </label>
                  ))}
                </fieldset>
                <button className="button" disabled={action.busy}>
                  Simpan identitas & modul
                </button>
              </form>
            </section>
            <section className="panel"><h2>Pengaturan terkait</h2><div className="actions">
              <Link className="button secondary" prefetch={false} href="/onboarding">Panduan setup</Link>
              {storefrontEnabled(user.data.organization?.modules ?? []) && <Link className="button secondary" prefetch={false} href="/storefront">Homepage toko</Link>}
              <Link className="button secondary" prefetch={false} href="/admin/staff">Akun staf lanjutan</Link>
              {user.data.organization?.modules.includes("POS") && <Link className="button secondary" prefetch={false} href="/admin/settings">Struk, pajak & pembayaran</Link>}
              {user.data.organization?.modules.includes("TABLES") && <Link className="button secondary" prefetch={false} href="/admin/tables">Kelola QR & meja</Link>}
            </div></section>
            <section
              className="panel branding-preview"
              style={{ borderTop: `6px solid ${draft.primaryColor}` }}
            >
              <span className="eyebrow">PRATINJAU BRANDING</span>
              {draft.coverKey && (
                <img
                  className="business-cover"
                  src={`/uploads/${draft.coverKey}`}
                  alt="Pratinjau sampul"
                />
              )}
              <div className="inline-form">
                {draft.logoKey && (
                  <img
                    className="outlet-logo"
                    src={`/uploads/${draft.logoKey}`}
                    alt="Logo bisnis"
                  />
                )}
                <h2>{draft.name}</h2>
              </div>
              <p>{draft.tagline}</p>
              <p className="muted">{draft.description}</p>
              <span
                className="brand-swatch"
                style={{ background: draft.secondaryColor }}
                aria-label="Warna pendamping"
              />
            </section>
            <InvitationManager />
            <MemberAccess />
            <section className="panel table-scroll">
              <h2>Akses outlet aktif</h2>
              <p>
                Tambahkan pengguna yang sudah memiliki akun. Setiap outlet
                menetapkan peran secara terpisah.
              </p>
              <table>
                <thead>
                  <tr>
                    <th>Pengguna</th>
                    <th>Email</th>
                    <th>Peran</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {members.data?.map((m) => (
                    <tr key={m.id}>
                      <td>{m.user.name}</td>
                      <td>{m.user.email}</td>
                      <td>{m.role}</td>
                      <td>{m.active ? "Aktif" : "Dicabut"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void action.run(async () => {
                    await mutate("/workspaces/members", {
                      email: f.get("email"),
                      role: f.get("role"),
                      active: f.get("active") === "on",
                    });
                    setSaved(true);
                  });
                }}
              >
                <div className="form-grid">
                  <Field label="Email pengguna">
                    <input name="email" type="email" required />
                  </Field>
                  <Field label="Peran">
                    <select name="role">
                      {roles.map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                  </Field>
                </div>
                <label className="option">
                  <input type="checkbox" name="active" defaultChecked />
                  Akses aktif (hapus centang untuk mencabut)
                </label>
                <button className="button" disabled={action.busy}>
                  Simpan akses outlet
                </button>
              </form>
            </section>
          </>
        )
      )}
    </StaffShell>
  );
}
