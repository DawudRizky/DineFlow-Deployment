"use client";
import { useState } from "react";
import Link from "next/link";
import { api } from "../../../lib/api";
import { useAction } from "../../../lib/hooks";
import { ErrorMessage, Field } from "../../../components/ui";
import { useSecretLink } from "../../../lib/secret-link";
export default function ActivateAccount() {
    const { token } = useSecretLink();
    const [done, setDone] = useState(false);
    const action = useAction();
    return <main className="login-form"><h1>Aktivasi akun</h1>{done ? <><p className="success">Akun aktif. Silakan masuk menggunakan kata sandi Anda.</p><Link href="/staff/login">Masuk ke workspace</Link></> : <><p>Tentukan kata sandi untuk akun yang dibuat superadmin.</p><form onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); void action.run(async () => { await api("/auth/activate", { method: "POST", body: { token, password: f.get("password") } }); setDone(true); }); }}><Field label="Kata sandi baru"><input name="password" type="password" minLength={12} maxLength={200} required autoComplete="new-password"/></Field><ErrorMessage message={action.error || (!token ? "Buka tautan aktivasi yang diberikan administrator." : "")}/><button className="button" disabled={!token || action.busy}>Aktifkan akun</button></form></>}</main>;
}
