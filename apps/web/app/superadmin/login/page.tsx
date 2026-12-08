"use client";
import { useState } from "react";
import { platformName } from "@dineflow/contracts";
import { api } from "../../../lib/api";
import { useAction } from "../../../lib/hooks";
import { ErrorMessage, Field } from "../../../components/ui";
export default function PlatformLogin() {
    const action = useAction();
    const [code, setCode] = useState("");
    return <main className="login"><section className="login-story"><h1>{platformName}</h1><p>Administrasi platform</p></section><section className="login-form"><h2>Login superadmin</h2><p>Gunakan akun platform dan kode authenticator.</p><form onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); void action.run(async () => { await api("/platform/login", { method: "POST", body: { email: f.get("email"), password: f.get("password"), code } }); window.location.assign("/superadmin"); }); }}>
    <Field label="Email superadmin"><input type="email" name="email" required autoComplete="username"/></Field>
    <Field label="Kata sandi"><input type="password" name="password" required autoComplete="current-password"/></Field>
    <Field label="Kode authenticator"><input value={code} onChange={e => setCode(e.target.value)} inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required autoComplete="one-time-code"/></Field>
    <ErrorMessage message={action.error}/><button className="button" disabled={action.busy}>Masuk superadmin</button>
  </form></section></main>;
}
