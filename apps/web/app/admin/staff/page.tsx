"use client";
import { staffPasswordLimits, Role, roles } from "@dineflow/contracts";
import { useState } from "react";
import { ErrorMessage, Field } from "../../../components/ui";
import { api } from "../../../lib/api";
import { useAction, useResource } from "../../../lib/hooks";
interface Member {
  id: string;
  email: string;
  name: string;
  role: Role;
  active: boolean;
}
const newStaffDraft = () => ({
  name: "",
  email: "",
  password: "",
  role: "CASHIER" as Role,
});
export default function StaffAdmin() {
  const r = useResource<Member[]>("/admin/staff");
  const a = useAction(r.reload);
  const [draft, setDraft] = useState(newStaffDraft);
  const [editing, setEditing] = useState("");
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">TIM & AKSES</span>
          <h1>Tim yang saling melengkapi.</h1>
          <p>
            Akun staf dibuat owner. Kata sandi baru minimal{" "}
            {staffPasswordLimits.min} karakter.
          </p>
        </div>
      </div>
      <ErrorMessage message={r.error || a.error} />
      <section className="panel">
        <h2>
          {editing ? "Edit staf / reset kata sandi" : "Tambah anggota tim"}
        </h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void a.run(async () => {
              await api(`/admin/staff${editing ? `/${editing}` : ""}`, {
                method: editing ? "PATCH" : "POST",
                body: draft,
              });
              setEditing("");
              setDraft(newStaffDraft());
            });
          }}
        >
          <div className="form-grid">
            <Field label="Nama">
              <input
                required
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </Field>
            <Field label="Email">
              <input
                required
                type="email"
                value={draft.email}
                onChange={(e) => setDraft({ ...draft, email: e.target.value })}
              />
            </Field>
            <Field label="Kata sandi baru">
              <input
                required
                type="password"
                minLength={staffPasswordLimits.min}
                maxLength={staffPasswordLimits.max}
                autoComplete="new-password"
                value={draft.password}
                onChange={(e) =>
                  setDraft({ ...draft, password: e.target.value })
                }
              />
            </Field>
            <Field label="Peran">
              <select
                value={draft.role}
                onChange={(e) =>
                  setDraft({ ...draft, role: e.target.value as Role })
                }
              >
                {roles.map((role) => (
                  <option key={role}>{role}</option>
                ))}
              </select>
            </Field>
          </div>
          <button className="button" disabled={a.busy}>
            Simpan staf
          </button>
        </form>
      </section>
      <section className="panel table-scroll">
        <table>
          <thead>
            <tr>
              <th>Nama</th>
              <th>Email</th>
              <th>Peran</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {r.data?.map((u) => (
              <tr key={u.id}>
                <td>{u.name}</td>
                <td>{u.email}</td>
                <td>{u.role}</td>
                <td>{u.active ? "Aktif" : "Nonaktif"}</td>
                <td>
                  <div className="actions">
                    <button
                      className="text-button"
                      onClick={() => {
                        setEditing(u.id);
                        setDraft({
                          name: u.name,
                          email: u.email,
                          role: u.role,
                          password: "",
                        });
                      }}
                    >
                      Edit / reset
                    </button>
                    <button
                      className="text-button danger-text"
                      disabled={a.busy || !u.active}
                      onClick={() =>
                        void a.run(() =>
                          api(`/admin/staff/${u.id}`, { method: "DELETE" }),
                        )
                      }
                    >
                      Nonaktifkan
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
