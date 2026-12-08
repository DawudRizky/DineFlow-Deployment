"use client";
import { useEffect, useState } from "react";
import type { InvitationPreview, StaffIdentity } from "@dineflow/contracts";
import { AccountPage } from "../../../components/account-page";
import { ErrorMessage, Field, Loading } from "../../../components/ui";
import { mutate } from "../../../lib/api";
import { useAction } from "../../../lib/hooks";
import { useSecretLink } from "../../../lib/secret-link";
export default function Invitation() {
  const { token, ready } = useSecretLink();
  const [preview, setPreview] = useState<InvitationPreview | null>(null);
  const [error, setError] = useState("");
  const action = useAction();
  useEffect(() => {
    if (!token) return;
    let active = true;
    void mutate<InvitationPreview>("/auth/invitations/inspect", { token })
      .then((data) => {
        if (active) setPreview(data);
      })
      .catch((e) => {
        if (active)
          setError(e instanceof Error ? e.message : "Undangan tidak tersedia");
      });
    return () => {
      active = false;
    };
  }, [token]);
  return (
    <AccountPage title="Terima undangan tim">
      <ErrorMessage message={error || action.error} />
      {!ready || (!preview && token && !error) ? (
        <Loading />
      ) : !token ? (
        <p className="error">
          Buka kembali tautan undangan lengkap dari owner.
        </p>
      ) : (
        preview && (
          <>
            <p>
              <strong>{preview.businessName}</strong> / {preview.outletName}
            </p>
            <p>
              Undangan untuk <strong>{preview.email}</strong>, peran{" "}
              {preview.role}. Anda hanya memperoleh akses ke outlet ini.
            </p>
            {!preview.existingAccount ? <p className="error">Akun harus dibuat superadmin dan diaktivasi sebelum menerima undangan. Hubungi owner atau administrator platform.</p> : <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                void action.run(async () => {
                  const user = await mutate<StaffIdentity>(
                    "/auth/invitations/accept",
                    {
                      token,
                      password: f.get("password"),
                    },
                  );
                  window.location.assign(
                    user.role === "KITCHEN"
                      ? "/kitchen"
                      : user.role === "CASHIER"
                        ? "/pos"
                        : "/finance",
                  );
                });
              }}
            >
              {preview.existingAccount ? (
                <p>
                  Masuk menggunakan kata sandi akun penerima untuk menyetujui
                  undangan.
                </p>
              ) : (
                <Field label="Nama Anda">
                  <input
                    name="name"
                    required
                    maxLength={80}
                    autoComplete="name"
                  />
                </Field>
              )}
              <Field
                label={
                  preview.existingAccount
                    ? "Kata sandi akun"
                    : "Buat kata sandi"
                }
              >
                <input
                  name="password"
                  type="password"
                  minLength={preview.existingAccount ? 1 : 12}
                  maxLength={200}
                  required
                  autoComplete={
                    preview.existingAccount
                      ? "current-password"
                      : "new-password"
                  }
                />
              </Field>
              <button className="button" disabled={action.busy}>
                {preview.existingAccount
                  ? "Masuk & terima undangan"
                  : "Buat akun & terima undangan"}
              </button>
            </form>}
          </>
        )
      )}
    </AccountPage>
  );
}
