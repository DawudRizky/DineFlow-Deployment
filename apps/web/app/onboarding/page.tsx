"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  businessDate,
  onboardingAccountsSchema,
  accountTypes,
  accountTypeLabel,
  moduleNames,
  moduleLabels,
  money,
  type OnboardingView,
  type onboardingAccountSchema,
  type z,
  type BusinessModule,
} from "@dineflow/contracts";
import { StaffShell } from "../../components/staff-shell";
import { Dialog } from "../../components/dialog";
import { ErrorMessage, Field, Loading } from "../../components/ui";
import { api, mutate } from "../../lib/api";
import { useResource, useAction } from "../../lib/hooks";
type Draft = z.infer<typeof onboardingAccountSchema>;
export default function Onboarding() {
  const resource = useResource<OnboardingView>("/onboarding");
  const action = useAction(resource.reload);
  const [accounts, setAccounts] = useState<Draft[]>([]);
  const [modules, setModules] = useState<BusinessModule[]>([]);
  const [saved, setSaved] = useState(false);
  const [validation, setValidation] = useState("");
  const [review, setReview] = useState<{
    revision: number;
    mode: "CREATE" | "EXISTING";
    accounts: Draft[];
    key: string;
  } | null>(null);
  useEffect(() => {
    if (!resource.data) return;
    setAccounts(
      resource.data.draft?.accounts?.length
        ? resource.data.draft.accounts
        : [
            {
              name: "Kas utama",
              type: "CASH",
              openingBalance: 0,
              openingDate: businessDate(),
            },
          ],
    );
    setModules(
      resource.data.business.modules.filter((m): m is BusinessModule =>
        moduleNames.some((v) => v === m),
      ),
    );
  }, [resource.data]);
  const state = resource.data;
  return (
    <StaffShell>
      <div className="page-heading">
        <div>
          <span className="eyebrow">PANDUAN PENGATURAN</span>
          <h1>Siapkan workspace bisnis</h1>
          <p>
            Progres disimpan di server. Anda bisa keluar dan melanjutkan dari
            perangkat lain.
          </p>
        </div>
      </div>
      <ErrorMessage
        message={resource.error || validation || (!review ? action.error : "")}
      />
      {resource.loading ? (
        <Loading />
      ) : (
        state && (
          <>
            {state.step >= 4 ? (
              <section className="panel">
                <h2>Pengaturan sudah selesai</h2>
                <p>
                  Identitas, akun keuangan, dan modul dapat diubah melalui
                  pengaturan masing-masing.
                </p>
                <Link href="/finance" className="button">
                  Buka dashboard cashflow
                </Link>
              </section>
            ) : (
              <>
                <div className="onboarding-steps">
                  {["Identitas", "Akun & saldo awal", "Modul", "Tinjauan"].map(
                    (label, i) => (
                      <span
                        key={label}
                        className={state.step === i ? "active" : ""}
                      >
                        {i + 1}. {label}
                        {state.step > i ? " / selesai" : ""}
                      </span>
                    ),
                  )}
                </div>
                <button
                  className="button secondary"
                  disabled={action.busy}
                  onClick={() => void resource.reload()}
                >
                  Muat ulang progres
                </button>
                {state.step === 0 && (
                  <section className="panel">
                    <h2>Identitas bisnis dan outlet</h2>
                    <p className="muted">
                      Nama bisnis berlaku untuk seluruh cabang. Logo, sampul,
                      dan warna dapat dilengkapi nanti.
                    </p>
                    <form
                      key={state.revision}
                      onSubmit={(e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        void action.run(() =>
                          mutate("/onboarding/identity", {
                            revision: state.revision,
                            name: f.get("name"),
                            businessType: f.get("businessType"),
                            outletName: f.get("outletName"),
                            tagline: f.get("tagline"),
                            description: f.get("description"),
                          }),
                        );
                      }}
                    >
                      <div className="form-grid">
                        <Field label="Nama bisnis">
                          <input
                            name="name"
                            defaultValue={state.business.name}
                            required
                            maxLength={100}
                          />
                        </Field>
                        <Field label="Jenis bisnis">
                          <input
                            name="businessType"
                            defaultValue={state.business.businessType}
                            required
                            maxLength={50}
                          />
                        </Field>
                        <Field label="Nama outlet">
                          <input
                            name="outletName"
                            defaultValue={state.outletName}
                            required
                            maxLength={100}
                          />
                        </Field>
                        <Field label="Slogan">
                          <input
                            name="tagline"
                            defaultValue={state.business.tagline}
                            maxLength={180}
                          />
                        </Field>
                        <Field label="Deskripsi">
                          <textarea
                            name="description"
                            defaultValue={state.business.description}
                            maxLength={1000}
                          />
                        </Field>
                      </div>
                      <p className="muted">
                        Mata uang IDR / zona waktu Asia/Jakarta.
                      </p>
                      <button className="button" disabled={action.busy}>
                        Simpan identitas & lanjutkan
                      </button>
                    </form>
                  </section>
                )}
                {state.step === 1 && (
                  <section className="panel">
                    <h2>Akun keuangan dan saldo awal</h2>
                    <p>
                      Isi saldo yang sudah diverifikasi pada tanggal mulai
                      pencatatan. Saldo awal tidak dihitung sebagai penjualan.
                    </p>
                    {saved && (
                      <p className="success" role="status">
                        Draf akun tersimpan.
                      </p>
                    )}
                    {accounts.map((draft, index) => (
                      <fieldset key={index}>
                        <legend>Akun {index + 1}</legend>
                        <div className="form-grid">
                          <Field label={`Nama akun ${index + 1}`}>
                            <input
                              value={draft.name}
                              maxLength={100}
                              required
                              onChange={(e) =>
                                setAccounts((list) =>
                                  list.map((a, i) =>
                                    i === index
                                      ? { ...a, name: e.target.value }
                                      : a,
                                  ),
                                )
                              }
                            />
                          </Field>
                          <Field label={`Jenis akun ${index + 1}`}>
                            <select
                              value={draft.type}
                              onChange={(e) =>
                                setAccounts((list) =>
                                  list.map((a, i) =>
                                    i === index
                                      ? {
                                          ...a,
                                          type: e.target.value as Draft["type"],
                                        }
                                      : a,
                                  ),
                                )
                              }
                            >
                              {accountTypes.map((type) => (
                                <option key={type} value={type}>
                                  {accountTypeLabel(type)}
                                </option>
                              ))}
                            </select>
                          </Field>
                          <Field label={`Saldo awal akun ${index + 1} (Rp)`}>
                            <input
                              type="number"
                              min="0"
                              max="2000000000"
                              step="1"
                              value={draft.openingBalance}
                              onChange={(e) =>
                                setAccounts((list) =>
                                  list.map((a, i) =>
                                    i === index
                                      ? {
                                          ...a,
                                          openingBalance: Number(
                                            e.target.value,
                                          ),
                                        }
                                      : a,
                                  ),
                                )
                              }
                            />
                          </Field>
                          <Field label={`Tanggal saldo awal akun ${index + 1}`}>
                            <input
                              type="date"
                              value={draft.openingDate}
                              max={businessDate()}
                              onChange={(e) =>
                                setAccounts((list) =>
                                  list.map((a, i) =>
                                    i === index
                                      ? { ...a, openingDate: e.target.value }
                                      : a,
                                  ),
                                )
                              }
                            />
                          </Field>
                        </div>
                        <button
                          className="button secondary"
                          disabled={action.busy || accounts.length === 1}
                          onClick={() =>
                            setAccounts((list) =>
                              list.filter((_, i) => i !== index),
                            )
                          }
                        >
                          Hapus dari draf
                        </button>
                      </fieldset>
                    ))}
                    <div className="inline-form">
                      <button
                        className="button secondary"
                        disabled={action.busy || accounts.length >= 10}
                        onClick={() =>
                          setAccounts((list) => [
                            ...list,
                            {
                              name: "",
                              type: "BANK",
                              openingBalance: 0,
                              openingDate: businessDate(),
                            },
                          ])
                        }
                      >
                        Tambah akun pada draf
                      </button>
                      <button
                        className="button secondary"
                        disabled={action.busy}
                        onClick={() =>
                          void action.run(async () => {
                            await api("/onboarding/draft", {
                              method: "PATCH",
                              body: { revision: state.revision, accounts },
                            });
                            setSaved(true);
                          })
                        }
                      >
                        Simpan draf akun
                      </button>
                      <button
                        className="button"
                        disabled={action.busy}
                        onClick={() => {
                          const result = onboardingAccountsSchema.safeParse({
                            revision: state.revision,
                            accounts,
                            mode: "CREATE",
                          });
                          if (!result.success) {
                            setValidation(
                              result.error.issues
                                .map((i) => i.message)
                                .join(". "),
                            );
                            return;
                          }
                          setValidation("");
                          setReview({
                            ...result.data,
                            key: crypto.randomUUID(),
                          });
                        }}
                      >
                        Tinjau & buat akun
                      </button>
                    </div>
                    {state.accounts.length > 0 && (
                      <>
                        <p>
                          Akun yang sudah ada:{" "}
                          {state.accounts.map((a) => a.name).join(", ")}
                        </p>
                        <button
                          className="button secondary"
                          disabled={action.busy}
                          onClick={() =>
                            setReview({
                              revision: state.revision,
                              mode: "EXISTING",
                              accounts: [],
                              key: crypto.randomUUID(),
                            })
                          }
                        >
                          Gunakan akun yang sudah ada
                        </button>
                      </>
                    )}
                  </section>
                )}
                {state.step === 2 && (
                  <section className="panel">
                    <h2>Pilih modul operasional</h2>
                    <p>
                      Cashflow, laporan, akun keuangan, dan pengaturan akses
                      selalu tersedia. Pilihan modul berlaku untuk seluruh
                      cabang bisnis ini.
                    </p>
                    {moduleNames.map((m) => (
                      <label key={m} className="option">
                        <input
                          type="checkbox"
                          checked={modules.includes(m)}
                          onChange={(e) =>
                            setModules((current) =>
                              e.target.checked
                                ? [
                                    ...new Set([
                                      ...current,
                                      ...(m !== "POS" ? ["POS" as const] : []),
                                      m,
                                    ]),
                                  ]
                                : m === "POS"
                                  ? []
                                  : current.filter((v) => v !== m),
                            )
                          }
                        />
                        {moduleLabels[m]}
                      </label>
                    ))}
                    <p className="muted">
                      QR, meja, dan dapur memerlukan POS. Anda boleh melanjutkan
                      tanpa modul operasional.
                    </p>
                    <button
                      className="button"
                      disabled={action.busy}
                      onClick={() =>
                        void action.run(() =>
                          mutate("/onboarding/modules", {
                            revision: state.revision,
                            modules,
                          }),
                        )
                      }
                    >
                      Simpan modul & lanjutkan
                    </button>
                  </section>
                )}
                {state.step === 3 && (
                  <section className="panel">
                    <h2>Tinjau pengaturan</h2>
                    <div className="line-item">
                      <span>Bisnis</span>
                      <strong>{state.business.name}</strong>
                    </div>
                    <div className="line-item">
                      <span>Outlet</span>
                      <strong>{state.outletName}</strong>
                    </div>
                    <div className="line-item">
                      <span>Akun aktif</span>
                      <strong>
                        {state.accounts.map((a) => a.name).join(", ")}
                      </strong>
                    </div>
                    <div className="line-item">
                      <span>Modul opsional</span>
                      <strong>
                        {state.business.modules
                          .map((m) => moduleLabels[m as BusinessModule] ?? m)
                          .join(", ") || "Tidak ada"}
                      </strong>
                    </div>
                    <p>
                      Saldo awal yang sudah dibukukan dapat ditelusuri di
                      riwayat jurnal. Perubahan nominal memerlukan pembalikan,
                      bukan menimpa data lama.
                    </p>
                    <div className="inline-form">
                      <Link className="button secondary" href="/business">
                        Lihat pengaturan identitas
                      </Link>
                      <Link
                        className="button secondary"
                        href="/finance/accounts"
                      >
                        Lihat akun keuangan
                      </Link>
                      <button
                        className="button"
                        disabled={action.busy}
                        onClick={() =>
                          void action.run(async () => {
                            await mutate("/onboarding/complete", {
                              revision: state.revision,
                            });
                            window.location.assign("/finance");
                          })
                        }
                      >
                        Selesaikan pengaturan
                      </button>
                    </div>
                  </section>
                )}
              </>
            )}
            {review && (
              <Dialog
                label="Konfirmasi akun onboarding"
                onClose={() => {
                  if (!action.busy) setReview(null);
                }}
              >
                <h2>
                  {review.mode === "CREATE"
                    ? "Buat akun dan bukukan saldo awal?"
                    : "Gunakan akun yang sudah ada?"}
                </h2>
                {review.accounts.map((a, i) => (
                  <p key={i}>
                    {a.name} / {accountTypeLabel(a.type)} /{" "}
                    {money(a.openingBalance)} / {a.openingDate}
                  </p>
                ))}
                <p>
                  Seluruh akun dan saldo awal dibuat dalam satu transaksi.
                  Permintaan ulang tidak menggandakan pencatatan.
                </p>
                <ErrorMessage message={action.error} />
                <div className="inline-form">
                  <button
                    className="button secondary"
                    disabled={action.busy}
                    onClick={() => setReview(null)}
                  >
                    Batal
                  </button>
                  <button
                    className="button"
                    disabled={action.busy}
                    onClick={() =>
                      void action.run(async () => {
                        await mutate(
                          "/onboarding/accounts",
                          {
                            revision: review.revision,
                            accounts: review.accounts,
                            mode: review.mode,
                          },
                          review.key,
                        );
                        setReview(null);
                      })
                    }
                  >
                    Konfirmasi pengaturan akun
                  </button>
                </div>
              </Dialog>
            )}
          </>
        )
      )}
    </StaffShell>
  );
}
