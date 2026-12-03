"use client";
import { UtensilsCrossed } from "lucide-react";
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
          <UtensilsCrossed /> DineFlow
        </Link>
        <div>
          <span className="eyebrow">SELAMAT DATANG KEMBALI</span>
          <h1>
            Setiap pesanan,
            <br />
            awal cerita
            <br />
            <em>yang hangat.</em>
          </h1>
          <p>
            Semua yang dibutuhkan timmu.
            <br />
            Dalam satu alur yang sederhana.
          </p>
        </div>
        <small>Scan. Order. Serve.</small>
      </section>
      <section className="login-form">
        <span className="eyebrow">AREA STAF</span>
        <h2>Siap melayani?</h2>
        <p>Masuk untuk mulai mengelola outlet.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void action.run(async () => {
              const user = await mutate<{ role: string }>("/auth/login", {
                email: f.get("email"),
                password: f.get("password"),
              });
              router.push(user.role === "KITCHEN" ? "/kitchen" : "/pos");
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
        <small>Akun staf dibuat oleh pemilik outlet.</small>
      </section>
    </main>
  );
}
