"use client";
import { useState } from "react";
import { platformName, roles, formatDateTime, type ActivationDelivery, type PlatformIdentity, type PlatformAccount, type PlatformAccountList, type PlatformStats, type PlatformOutlet, type PlatformRequest } from "@dineflow/contracts";
import { api, mutate } from "../../lib/api";
import { useAction, useResource } from "../../lib/hooks";
import { Empty, ErrorMessage, Field, Loading } from "../../components/ui";
import Link from "next/link";
export default function Superadmin() {
    const identity = useResource<PlatformIdentity>("/platform/me");
    const [tab, setTab] = useState("accounts"), [page, setPage] = useState(1), [search, setSearch] = useState(""), [status, setStatus] = useState("ALL"), [selected, setSelected] = useState("");
    const [creating, setCreating] = useState(false), [newBusiness, setNewBusiness] = useState(false), [outletPage, setOutletPage] = useState(1), [outletSearch, setOutletSearch] = useState("");
    const [link, setLink] = useState(""), [message, setMessage] = useState("");
    const ready = !!identity.data;
    const stats = useResource<PlatformStats>(ready ? "/platform/stats" : null);
    const accounts = useResource<PlatformAccountList>(ready && tab === "accounts" ? `/platform/accounts?page=${page}&status=${status}&search=${encodeURIComponent(search)}` : null);
    const details = useResource<PlatformAccount & {
        activationDelivery:ActivationDelivery|null;
        sessions: {
            id: string;
            expiresAt: string;
        }[];
    }>(ready && selected ? `/platform/accounts/${selected}` : null);
    const outlets = useResource<{
        items: PlatformOutlet[];
        hasMore: boolean;
    }>(ready && creating && !newBusiness ? `/platform/outlets?page=${outletPage}&search=${encodeURIComponent(outletSearch)}` : null);
    const requests = useResource<{
        items: PlatformRequest[];
        hasMore: boolean;
    }>(ready && tab === "requests" ? `/platform/requests?page=${page}` : null);
    const logs = useResource<{
        items: {
            id: string;
            actorId: string;
            action: string;
            entityId: string;
            createdAt: string;
            reason: string | null;
        }[];
        hasMore: boolean;
    }>(ready && tab === "audit" ? `/platform/audit?page=${page}` : null);
    const mail=useResource<{available:boolean}>(ready && (creating || !!selected) ? "/platform/mail/status" : null);
    const action = useAction(async () => { await Promise.all([stats.reload(), accounts.reload(), details.reload(), requests.reload(), logs.reload()]); });
    if (identity.loading)
        return <Loading />;
    if (!identity.data)
        return <main className="login-form"><h1>Superadmin</h1><ErrorMessage message={identity.error}/><Link href="/superadmin/login">Login superadmin</Link></main>;
    const date = (v: string | null) => v ? formatDateTime(v) : "Belum tercatat";
    async function runAccount(kind: "activation" | "revoke" | "status") {
        if (!details.data)
            return;
        if (kind !== "activation" && !window.confirm(kind === "revoke" ? "Cabut semua sesi akun ini?" : "Ubah status akun global ini?"))
            return;
        const reason = kind === "status" ? window.prompt("Alasan perubahan status (minimal 5 karakter)") : null;
        if (kind === "status" && (!reason || reason.trim().length < 5))
            return;
        await action.run(async () => {
            setLink("");
            if (kind === "status")
                await api(`/platform/accounts/${selected}/status`, { method: "PATCH", body: { active: !details.data!.active, reason } });
            else {
                const result = await mutate<{
                    url?: string;
                }>(`/platform/accounts/${selected}/${kind}`);
                if (result.url)
                    setLink(result.url);
            }
            setMessage("Perubahan berhasil disimpan.");
        });
    }
    return <div className="flowbase-app"><main className="platform-dashboard">
    <header className="page-heading"><div><span className="eyebrow">ADMINISTRASI PLATFORM</span><h1>{platformName} Superadmin</h1><p>{identity.data.name} · {identity.data.email}</p></div><button className="button secondary" onClick={() => void action.run(async () => { await mutate("/platform/logout"); window.location.assign("/superadmin/login"); })}>Keluar superadmin</button></header>
    {stats.data && <section className="panel"><div className="actions"><span>Total akun: {stats.data.accounts}</span><span>Aktif: {stats.data.active}</span><span>Menunggu aktivasi: {stats.data.pending}</span><span>Nonaktif: {stats.data.inactive}</span><span>Permintaan: {stats.data.requests}</span></div></section>}
    <nav className="actions" aria-label="Menu superadmin">{[["accounts", "Akun pengguna"], ["requests", "Permintaan akun"], ["audit", "Audit platform"]].map(([value, label]) => <button key={value} className={`button ${tab === value ? "" : "secondary"}`} onClick={() => { setTab(value); setPage(1); setSelected(""); setLink(""); setMessage(""); }}>{label}</button>)}</nav>
    <ErrorMessage message={action.error || mail.error || stats.error || accounts.error || details.error || outlets.error || requests.error || logs.error}/>{message && <p className="success" role="status">{message}</p>}
    {tab === "accounts" && <>
      <section className="panel"><form className="inline-form" onSubmit={e => { e.preventDefault(); setPage(1); setSearch(String(new FormData(e.currentTarget).get("search") ?? "")); }}><Field label="Cari akun"><input name="search" maxLength={100} placeholder="Nama atau email"/></Field><Field label="Status akun"><select value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}><option value="ALL">Semua</option><option value="ACTIVE">Aktif</option><option value="PENDING">Menunggu aktivasi</option><option value="INACTIVE">Nonaktif</option></select></Field><button className="button secondary">Cari</button><button type="button" className="button" onClick={() => setCreating(!creating)}>{creating ? "Tutup formulir" : "Tambah akun"}</button></form></section>
      {creating && <section className="panel"><h2>Buat akun pengguna</h2><p>{mail.data?.available ? "Email aktivasi otomatis masuk antrean setelah akun dibuat." : "SMTP belum tersedia. Buat tautan aktivasi manual setelah menyimpan akun."}</p><Field label="Bisnis baru"><input type="checkbox" checked={newBusiness} onChange={e => setNewBusiness(e.target.checked)}/></Field>
        {!newBusiness && <><form className="inline-form" onSubmit={e => { e.preventDefault(); setOutletSearch(String(new FormData(e.currentTarget).get("search") ?? "")); setOutletPage(1); }}><Field label="Cari outlet"><input name="search" maxLength={100}/></Field><button className="button secondary">Cari outlet</button></form><div className="actions"><button className="text-button" disabled={outletPage === 1} onClick={() => setOutletPage(outletPage - 1)}>Outlet sebelumnya</button><span>Halaman {outletPage}</span><button className="text-button" disabled={!outlets.data?.hasMore} onClick={() => setOutletPage(outletPage + 1)}>Outlet berikutnya</button></div></>}
        <form key={String(newBusiness)} onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); const form = e.currentTarget; void action.run(async () => { const result = await mutate<{
                id: string;
            }>("/platform/accounts", { email: f.get("email"), name: f.get("name"), role: newBusiness ? "OWNER" : f.get("role"), ...(newBusiness ? { business: { name: f.get("businessName"), outletName: f.get("outletName"), slug: f.get("slug") } } : { outletId: f.get("outletId") }) }); setSelected(result.id); setLink(""); setMessage(mail.data?.available ? "Akun dibuat dan aktivasi masuk antrean email. Periksa status pada detail akun." : "Akun dibuat. Buat tautan aktivasi manual dari detail akun."); form.reset(); setCreating(false); }); }}><div className="form-grid"><Field label="Nama pengguna"><input name="name" required maxLength={80}/></Field><Field label="Email pengguna"><input name="email" type="email" required maxLength={200}/></Field>{newBusiness ? <><Field label="Nama bisnis"><input name="businessName" required maxLength={100}/></Field><Field label="Nama outlet"><input name="outletName" required maxLength={100}/></Field><Field label="Slug outlet"><input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" minLength={3} maxLength={60}/></Field></> : <><Field label="Outlet tujuan"><select name="outletId" required defaultValue=""><option value="" disabled>Pilih outlet</option>{outlets.data?.items.map(o => <option key={o.id} value={o.id}>{o.organization.name} / {o.name}</option>)}</select></Field><Field label="Peran awal"><select name="role">{roles.map(r => <option key={r}>{r}</option>)}</select></Field></>}</div><button className="button" disabled={action.busy || (!newBusiness && !outlets.data?.items.length)}>Buat akun menunggu aktivasi</button></form></section>}
      {accounts.loading ? <Loading /> : <section className="panel table-scroll"><table><thead><tr><th>Nama</th><th>Email</th><th>Status</th><th>Login terakhir</th><th>Detail</th></tr></thead><tbody>{accounts.data?.items.map(u => <tr key={u.id}><td>{u.name}</td><td>{u.email}</td><td>{u.activationPending ? "Menunggu aktivasi" : u.active ? "Aktif" : "Nonaktif"}</td><td>{date(u.lastLoginAt)}</td><td><button className="text-button" onClick={() => { setSelected(u.id); setLink(""); }}>Lihat detail {u.name}</button></td></tr>)}</tbody></table>{!accounts.data?.items.length && <Empty>Tidak ada akun yang cocok.</Empty>}</section>}
      {selected && <section className="panel"><h2>Detail akun</h2><p>{mail.data?.available ? "SMTP terkonfigurasi; pengiriman email perlu diperiksa melalui status." : "SMTP belum tersedia; gunakan tautan manual."}</p>{details.loading ? <Loading /> : details.data && <><p>{details.data.name} · {details.data.email}</p><p>Dibuat: {date(details.data.createdAt)} · Sesi aktif: {details.data.sessions.length}</p><ul>{details.data.memberships.map(m => <li key={m.outlet.id}>{m.outlet.organization.name} / {m.outlet.name} · {m.role} · {m.active ? "Akses aktif" : "Akses dicabut"}</li>)}</ul><ActivationEmailStatus delivery={details.data.activationDelivery}/><button className="text-button" onClick={()=>void details.reload()}>Perbarui status email</button><div className="actions">{details.data.activationPending ? <button className="button" disabled={action.busy} onClick={() => void runAccount("activation")}>Buat / kirim ulang tautan aktivasi</button> : <button className="button secondary" disabled={action.busy} onClick={() => void runAccount("status")}>{details.data.active ? "Nonaktifkan akun global" : "Aktifkan kembali"}</button>}<button className="button secondary" disabled={action.busy} onClick={() => void runAccount("revoke")}>Cabut seluruh sesi</button><button className="button secondary" disabled={action.busy || !details.data.activationPending || !mail.data?.available} onClick={()=>void action.run(async()=>{await mutate(`/platform/accounts/${selected}/activation/email`);setLink("");setMessage("Permintaan email aktivasi tercatat. Periksa status pengiriman; antrean bukan konfirmasi email diterima.");})}>Kirim ulang email aktivasi</button><button className="text-button" onClick={() => { setSelected(""); setLink(""); }}>Tutup detail</button></div><button className="button secondary" disabled={action.busy || details.data.activationPending || !details.data.active} onClick={() => {if(window.confirm("Minta pengiriman email pemulihan password?"))void action.run(async()=>{await mutate(`/platform/accounts/${selected}/recovery`);setMessage("Permintaan pemulihan masuk antrean email. Status ini bukan konfirmasi email terkirim.");});}}>Minta email pemulihan password</button></>}{link && <><Field label="Tautan aktivasi"><input readOnly value={link} onFocus={e => e.currentTarget.select()}/></Field><p>Berlaku 24 jam, sekali pakai. Bagikan secara aman kepada pemilik email. Ini tautan manual; tautan sebelumnya, termasuk yang ada di email, sudah tidak berlaku.</p></>}</section>}
    </>}
    {tab === "requests" && (requests.loading ? <Loading /> : <section className="panel"><h2>Permintaan akun menunggu persetujuan</h2>{requests.data?.items.map(r => <article className="panel" key={r.id}><h3>{r.name}</h3><p>{r.email} · {r.role} · Outlet {r.outletId}</p><div className="actions">{[true, false].map(approved => <button key={String(approved)} className="button secondary" disabled={action.busy} onClick={() => { if (!window.confirm(approved ? "Setujui pembuatan akun?" : "Tolak permintaan akun?"))
        return; const reason = window.prompt("Alasan (minimal 5 karakter)"); if (!reason || reason.trim().length < 5)
        return; void action.run(async () => { const result = await mutate<{
        accountId: string | null;
    }>(`/platform/requests/${r.id}/review`, { approved, reason }); setMessage(approved ? "Permintaan disetujui. Buka detail akun untuk membuat tautan aktivasi." : "Permintaan ditolak."); if (result.accountId) {
        setTab("accounts");
        setPage(1);
        setSelected(result.accountId);
        setLink("");
    } }); }}>{approved ? "Setujui" : "Tolak"}</button>)}</div></article>)}{!requests.data?.items.length && <Empty>Tidak ada permintaan tertunda.</Empty>}</section>)}
    {tab === "audit" && (logs.loading ? <Loading /> : <section className="panel table-scroll"><h2>Audit platform</h2><table><thead><tr><th>Waktu</th><th>Tindakan</th><th>Aktor</th><th>Target</th><th>Alasan</th></tr></thead><tbody>{logs.data?.items.map(l => <tr key={l.id}><td>{date(l.createdAt)}</td><td>{l.action}</td><td>{l.actorId}</td><td>{l.entityId}</td><td>{l.reason ?? "—"}</td></tr>)}</tbody></table></section>)}
    <div className="actions"><button className="button secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Sebelumnya</button><span>Halaman {page}</span><button className="button secondary" disabled={!(tab === "accounts" ? accounts.data : tab === "requests" ? requests.data : logs.data)?.hasMore} onClick={() => setPage(page + 1)}>Berikutnya</button></div>
  </main></div>;
}

function ActivationEmailStatus({delivery:d}:{delivery:ActivationDelivery|null}) {
if(!d) return <p>Status aktivasi: belum ada tautan.</p>;
const state=d.consumedAt?"Akun telah diaktivasi":d.lastErrorCode && d.attempts>=3?"Gagal setelah tiga percobaan":d.revokedAt?"Tautan dicabut":new Date(d.expiresAt).getTime()<=Date.now()?"Tautan kedaluwarsa":!d.emailRequestedAt?"Tautan manual, tidak dikirim email":d.deliveredAt?"Diterima server SMTP; penerimaan inbox belum dikonfirmasi":d.lastErrorCode?"Pengiriman gagal sementara; menunggu retry":"Masuk antrean email";
return <div role="status"><p>Status aktivasi: {state}</p>{d.emailRequestedAt&&<p>Percobaan: {d.attempts}/3{d.lastErrorCode && d.attempts<3 && !d.revokedAt ? ` ? Percobaan berikutnya: ${formatDateTime(d.nextAttemptAt)}` : ""}</p>}</div>;
}
