"use client";
import { useState } from "react";
import Link from "next/link";
import { AccountPage } from "../../../components/account-page";
import { ErrorMessage, Field, Loading } from "../../../components/ui";
import { mutate } from "../../../lib/api";
import { useAction } from "../../../lib/hooks";
import { useSecretLink } from "../../../lib/secret-link";
export default function Reset() {
  const { token, ready } = useSecretLink();
  const action = useAction();
  const [done, setDone] = useState(false);
  return (
    <AccountPage title="Buat kata sandi baru">
      {!ready ? (
        <Loading />
      ) : done ? (
        <div className="success" role="status">
          Kata sandi diperbarui dan sesi lama dicabut.{" "}
          <Link href="/staff/login">Masuk kembali</Link>
        </div>
      ) : !token ? (
        <p className="error">
          Buka kembali tautan lengkap dari email pemulihan.
        </p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const password = new FormData(e.currentTarget).get("password");
            void action.run(async () => {
              await mutate("/auth/password/reset", { token, password });
              setDone(true);
            });
          }}
        >
          <p>
            Tautan hanya bisa dipakai sekali. Mengganti kata sandi akan
            mengeluarkan akun dari semua perangkat.
          </p>
          <Field label="Kata sandi baru">
            <input
              name="password"
              type="password"
              minLength={12}
              maxLength={200}
              autoComplete="new-password"
              required
              disabled={action.busy}
            />
          </Field>
          <ErrorMessage message={action.error} />
          <button className="button" disabled={action.busy}>
            Simpan kata sandi baru
          </button>
        </form>
      )}
    </AccountPage>
  );
}
