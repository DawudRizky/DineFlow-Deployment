"use client";
import { roles, type Role, type PlatformRequest } from "@dineflow/contracts";
import Link from "next/link";
import { useState } from "react";
import { ErrorMessage, Field, Loading, Empty } from "../../../components/ui";
import { api, mutate } from "../../../lib/api";
import { useAction, useResource } from "../../../lib/hooks";
export default function StaffAdmin() {
    const members = useResource<{
        id: string;
        name: string;
        email: string;
        role: Role;
        active: boolean;
    }[]>("/admin/staff");
    const requests = useResource<PlatformRequest[]>("/workspaces/account-requests");
    const action = useAction(async () => { await Promise.all([members.reload(), requests.reload()]); });
    const [message, setMessage] = useState("");
    return <><div className="page-heading"><div><span className="eyebrow">TIM & AKSES</span><h1>Kelola anggota tim</h1><p>Akun baru dibuat superadmin. Owner mengelola akses outlet dan mengajukan kebutuhan akun.</p></div><Link className="button secondary" href="/business">Undang akun tersedia / atur izin</Link></div><ErrorMessage message={members.error || requests.error || action.error}/>{message && <p className="success">{message}</p>}
    <section className="panel"><h2>Ajukan akun baru ke superadmin</h2><form onSubmit={e => { e.preventDefault(); const form = e.currentTarget; const f = new FormData(form); void action.run(async () => { await mutate("/workspaces/account-requests", { name: f.get("name"), email: f.get("email"), role: f.get("role") }); setMessage("Permintaan tercatat. Akun belum dibuat sampai disetujui superadmin."); form.reset(); }); }}><div className="form-grid"><Field label="Nama pengguna"><input name="name" required maxLength={80}/></Field><Field label="Email pengguna"><input name="email" type="email" required maxLength={200}/></Field><Field label="Peran yang diajukan"><select name="role" defaultValue="CASHIER">{roles.map(r => <option key={r}>{r}</option>)}</select></Field></div><button className="button" disabled={action.busy}>Ajukan akun</button></form></section>
    <section className="panel table-scroll"><h2>Anggota outlet</h2>{members.loading ? <Loading /> : <table><thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>Akses outlet</th><th>Aksi</th></tr></thead><tbody>{members.data?.map(m => <tr key={m.id}><td>{m.name}</td><td>{m.email}</td><td>{m.role}</td><td>{m.active ? "Aktif" : "Dicabut"}</td><td><button className="text-button danger-text" disabled={action.busy || !m.active} onClick={() => { if (window.confirm("Cabut akses pengguna dari outlet ini?"))
        void action.run(() => api(`/admin/staff/${m.id}`, { method: "DELETE" })); }}>Cabut akses outlet</button></td></tr>)}</tbody></table>}</section>
    <section className="panel"><h2>Permintaan akun terbaru</h2>{requests.loading ? <Loading /> : requests.data?.length ? <ul>{requests.data.map(r => <li key={r.id}>{r.name} · {r.email} · {r.status}{r.reason ? ` · ${r.reason}` : ""}</li>)}</ul> : <Empty>Belum ada permintaan akun.</Empty>}</section>
  </>;
}
