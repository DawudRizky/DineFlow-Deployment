"use client";
import { platformName } from "@dineflow/contracts";
import { ChartNoAxesCombined } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ErrorMessage, Field } from "../../../components/ui";
import { mutate } from "../../../lib/api";
import { useAction } from "../../../lib/hooks";
export default function Login() {
  const action = useAction();
  const router = useRouter();
  return (
    <main className="login">
      <section className="login-story">
        <Link className="brand" href="/">
          <ChartNoAxesCombined /> {platformName}
        </Link>
        <div>
          <span className="eyebrow">SELAMAT DATANG KEMBALI</span>
          <h1>
            Setiap bisnis,
            <br />
            punya alur
            <br />
            <em>yang jelas.</em>
          </h1>
          <p>
            Semua yang dibutuhkan timmu.
            <br />
            Dalam satu alur yang sederhana.
          </p>
        </div>
        <small>Satu platform. Kendali keuangan usahamu.</small>
      </section>
      <section className="login-form">
        <span className="eyebrow">AKUN PLATFORM</span>
        <h2>Selamat datang kembali</h2>
        <p>Masuk dengan email dan kata sandi akun Anda.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void action.run(async () => {
              const user = await mutate<{ role: string }>("/auth/login", {
                email: f.get("email"),
                password: f.get("password"),
              });
              if (user.role === "SUPERADMIN") {
                window.location.assign("/superadmin");
                return;
              }
              if (user.role === "OWNER") {
                const state = await import("../../../lib/api").then(({ api }) =>
                  api<{ step: number }>("/onboarding"),
                );
                if (state.step < 4) {
                  router.push("/onboarding");
                  return;
                }
              }
              router.push(
                user.role === "KITCHEN"
                  ? "/kitchen"
                  : user.role === "CASHIER"
                    ? "/pos"
                    : "/finance",
              );
            });
          }}
        >
          <Field label="Email">
            <input
              name="email"
              type="email"
              autoComplete="username"
              placeholder="nama@outlet.id"
              required
            />
          </Field>
          <Field label="Kata sandi">
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </Field>
          <ErrorMessage message={action.error} />
          <button disabled={action.busy} className="button wide">
            {action.busy ? "Memproses…" : "Masuk ke workspace"}
          </button>
        </form>
        <p>
          <Link href="/staff/forgot-password">Lupa kata sandi?</Link>
        </p>
        <small>
          Akun dibuat oleh superadmin. Hubungi pengelola platform untuk akses baru.
        </small>
      </section>
    </main>
  );
}
