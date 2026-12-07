"use client";
import { useState } from "react";
import { AccountPage } from "../../../components/account-page";
import { ErrorMessage, Field, Loading } from "../../../components/ui";
import { mutate } from "../../../lib/api";
import { useResource, useAction } from "../../../lib/hooks";
export default function Forgot() {
  const status = useResource<{ available: boolean }>("/auth/password/status");
  const action = useAction();
  const [message, setMessage] = useState("");
  return (
    <AccountPage title="Pulihkan kata sandi">
      <p>
        Masukkan email akun Anda untuk meminta tautan pemulihan yang berlaku 30
        menit.
      </p>
      {status.loading ? (
        <Loading />
      ) : status.error ? null : !status.data?.available ? (
        <p className="error">
          Email pemulihan belum diaktifkan. Hubungi owner atau administrator
          aplikasi.
        </p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const email = new FormData(e.currentTarget).get("email");
            void action.run(async () => {
              const result = await mutate<{ message: string }>(
                "/auth/password/forgot",
                { email },
              );
              setMessage(result.message);
            });
          }}
        >
          <Field label="Email akun">
            <input
              name="email"
              type="email"
              required
              maxLength={200}
              autoComplete="email"
              disabled={action.busy}
            />
          </Field>
          <button className="button" disabled={action.busy}>
            Minta tautan pemulihan
          </button>
        </form>
      )}
      <ErrorMessage message={status.error || action.error} />
      {message && (
        <p className="success" role="status">
          {message}
        </p>
      )}
    </AccountPage>
  );
}
