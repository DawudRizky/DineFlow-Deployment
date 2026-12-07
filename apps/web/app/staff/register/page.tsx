"use client";
import { platformName } from "@dineflow/contracts";
import Link from "next/link";
import { ErrorMessage, Field } from "../../../components/ui";
import { mutate } from "../../../lib/api";
import { useAction } from "../../../lib/hooks";
export default function Register() {
  const action = useAction();
  return (
    <main className="login">
      <section className="login-story">
        <Link className="brand" href="/">
          {platformName}
        </Link>
        <div>
          <span className="eyebrow">MULAI KELOLA KEUANGAN</span>
          <h1>
            Kenali arus kas.
            <br />
            Kembangkan usahamu.
          </h1>
          <p>
            Buat bisnis, siapkan akun keuangan, dan catat transaksi pertama
            Anda.
          </p>
        </div>
        <small>Satu akun untuk beberapa bisnis dan cabang.</small>
      </section>
      <section className="login-form">
        <h2>Buat workspace bisnis</h2>
        <p>
          Mulai dengan cashflow. Pengaturan identitas dan modul dapat dilengkapi
          setelah masuk.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void action.run(async () => {
              await mutate(
                "/auth/register",
                Object.fromEntries(
                  [
                    "email",
                    "password",
                    "userName",
                    "name",
                    "outletName",
                    "slug",
                    "businessType",
                  ].map((key) => [key, f.get(key)]),
                ),
              );
              window.location.assign("/onboarding");
            });
          }}
        >
          <div className="form-grid">
            <Field label="Nama Anda">
              <input
                name="userName"
                required
                maxLength={80}
                autoComplete="name"
              />
            </Field>
            <Field label="Email">
              <input
                name="email"
                type="email"
                required
                maxLength={200}
                autoComplete="username"
              />
            </Field>
            <Field label="Kata sandi (minimal 12 karakter)">
              <input
                name="password"
                type="password"
                minLength={12}
                maxLength={200}
                required
                autoComplete="new-password"
              />
            </Field>
            <Field label="Nama bisnis">
              <input name="name" required maxLength={100} />
            </Field>
            <Field label="Jenis bisnis">
              <select name="businessType">
                {[
                  "GENERAL",
                  "RETAIL",
                  "BAKERY",
                  "CAFE",
                  "RESTAURANT",
                  "SERVICE",
                  "LAUNDRY",
                  "BARBERSHOP",
                  "ONLINE_SHOP",
                ].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field label="Nama outlet pertama">
              <input name="outletName" required maxLength={100} />
            </Field>
            <Field label="Slug outlet (unik)">
              <input
                name="slug"
                required
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                minLength={3}
                maxLength={60}
                placeholder="usaha-saya-utama"
              />
            </Field>
          </div>
          <p className="muted">
            IDR / Asia/Jakarta. Cashflow aktif; modul operasional opsional.
          </p>
          <ErrorMessage message={action.error} />
          <button className="button wide" disabled={action.busy}>
            {action.busy ? "Membuat workspace..." : "Buat akun & lanjutkan"}
          </button>
        </form>
        <p>
          Sudah memiliki akun? <Link href="/staff/login">Masuk</Link>
        </p>
      </section>
    </main>
  );
}
