"use client";
import {
  settingsLimits,
  themes,
  themeLabels,
  paperWidths,
  imageFormatLabels,
  Catalog,
  paymentMethodLabel,
  paymentMethods,
  settingsSchema,
  z,
} from "@dineflow/contracts";
import { useEffect, useState } from "react";
import { BasisPointsField } from "../../../components/basis-points-field";
import { ImageUploadField } from "../../../components/image-upload-field";
import { ErrorMessage, Field, Loading } from "../../../components/ui";
import { api } from "../../../lib/api";
import { useAction, useResource } from "../../../lib/hooks";
type Settings = z.infer<typeof settingsSchema>;
export default function SettingsPage() {
  const r = useResource<Catalog>("/pos/catalog");
  const a = useAction(r.reload);
  const uploadAction = useAction();
  const [draft, setDraft] = useState<Settings | null>(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (r.data) {
      setDraft(settingsSchema.strip().parse(r.data.outlet));
    }
  }, [r.data]);
  if (!draft) return <Loading />;
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">PENGATURAN OUTLET</span>
          <h1>Sentuhan khas usahamu.</h1>
          <p>Rupiah · Bahasa Indonesia · Asia/Jakarta</p>
        </div>
      </div>
      <ErrorMessage message={r.error || a.error || uploadAction.error} />
      {saved && <p className="success">Pengaturan disimpan.</p>}
      <section className="panel">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void a.run(async () => {
              await api("/admin/settings", {
                method: "PATCH",
                body: settingsSchema.parse(draft),
              });
              setSaved(true);
            });
          }}
        >
          <div className="form-grid">
            <Field label="Nama outlet">
              <input
                required
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </Field>
            <Field label="Tema">
              <select
                value={draft.theme}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    theme: e.target.value as Settings["theme"],
                  })
                }
              >
                {themes.map((theme) => (
                  <option key={theme} value={theme}>
                    {themeLabels[theme]}
                  </option>
                ))}
              </select>
            </Field>
            <BasisPointsField
              label="Service charge (%)"
              value={draft.serviceBps}
              onChange={(serviceBps) => setDraft({ ...draft, serviceBps })}
            />
            <BasisPointsField
              label="Pajak (%)"
              value={draft.taxBps}
              onChange={(taxBps) => setDraft({ ...draft, taxBps })}
            />
            <Field label="Lebar kertas printer">
              <select
                value={draft.paperWidth}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    paperWidth: e.target.value as Settings["paperWidth"],
                  })
                }
              >
                {paperWidths.map((width) => (
                  <option key={width} value={width}>
                    {width} mm
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Pesan pada struk">
              <input
                maxLength={settingsLimits.footer}
                value={draft.footer}
                onChange={(e) => setDraft({ ...draft, footer: e.target.value })}
              />
            </Field>
          </div>
          <label className="option">
            <input
              type="checkbox"
              checked={draft.taxOnService}
              onChange={(e) =>
                setDraft({ ...draft, taxOnService: e.target.checked })
              }
            />{" "}
            Dasar pajak mencakup service charge
          </label>
          <fieldset>
            <legend>Metode pembayaran</legend>
            {paymentMethods.map((m) => (
              <label key={m} className="option">
                <input
                  type="checkbox"
                  checked={draft.paymentMethods.includes(m)}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      paymentMethods: e.target.checked
                        ? [...draft.paymentMethods, m]
                        : draft.paymentMethods.filter((v) => v !== m),
                    })
                  }
                />
                {paymentMethodLabel(m)}
              </label>
            ))}
          </fieldset>
          <p className="muted">
            Tarif ditentukan pemilik sesuai kebijakan usahanya. Pembayaran
            non-tunai diverifikasi secara manual.
          </p>
          <ImageUploadField
            label={`Logo outlet (${[...imageFormatLabels].sort((a, b) => (a === "PNG" ? -1 : b === "PNG" ? 1 : 0)).join(", ")})`}
            disabled={a.busy || uploadAction.busy}
            run={uploadAction.run}
            onUploaded={(key) =>
              setDraft((current) =>
                current ? { ...current, logoKey: key } : current,
              )
            }
          />
          <label className="option">
            <input
              type="checkbox"
              checked={!draft.convenienceMode}
              onChange={(e) =>
                setDraft({ ...draft, convenienceMode: !e.target.checked })
              }
            />{" "}
            Minta kode untuk pemesanan di meja (opsional)
          </label>
          <p className="muted">
            Secara default pelanggan cukup scan QR dan langsung memesan.
            Aktifkan pembatasan kode hanya bila diperlukan; takeaway selalu
            tanpa kode.
          </p>
          <button className="button" disabled={a.busy || uploadAction.busy}>
            Simpan pengaturan
          </button>
        </form>
      </section>
    </>
  );
}
