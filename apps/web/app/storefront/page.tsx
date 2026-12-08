"use client";
import { useEffect, useState } from "react";
import {
  defaultHomepage,
  homepageSchema,
  homepageSectionLabels,
  storefrontEnabled,
  type HomepageConfig,
  type Catalog,
  type StaffIdentity,
} from "@dineflow/contracts";
import { useResource, useAction } from "../../lib/hooks";
import { mutate } from "../../lib/api";
import { ErrorMessage, Field, Loading, Empty } from "../../components/ui";
import { ImageUploadField } from "../../components/image-upload-field";
import { Dialog } from "../../components/dialog";
import { HomepagePreview } from "../../features/storefront/homepage-preview";

type EditorState = {
  draft: HomepageConfig;
  published: HomepageConfig;
  revision: number;
  publishedRevision: number;
  canRestore: boolean;
  catalog: Catalog;
};
export default function StorefrontEditor() {
  const identity = useResource<StaffIdentity>("/auth/me");
  const allowed =
    identity.data?.role === "OWNER" &&
    storefrontEnabled(identity.data.organization?.modules ?? []);
  const resource = useResource<EditorState>(allowed ? "/storefront" : null);
  const action = useAction();
  const [draft, setDraft] = useState<HomepageConfig | null>(null);
  const [mobile, setMobile] = useState(false);
  const [showPublished, setShowPublished] = useState(false);
  const [pending, setPending] = useState<
    "publish" | "reset" | "restore" | null
  >(null);
  const [success, setSuccess] = useState("");
  useEffect(() => {
    if (resource.data) setDraft(resource.data.draft);
  }, [resource.data]);
  if (identity.loading || resource.loading) return <Loading />;
  if (!allowed)
    return (
      <Empty>
        Editor tersedia bagi owner dengan modul storefront aktif. Aktifkan
        melalui Identitas & modul.
      </Empty>
    );
  if (!resource.data || !draft)
    return <ErrorMessage message={resource.error} />;
  const state = resource.data;
  const change = (
    index: number,
    values: Partial<HomepageConfig["sections"][number]>,
  ) =>
    setDraft(
      (current) =>
        current && {
          ...current,
          sections: current.sections.map((s, i) =>
            i === index ? { ...s, ...values } : s,
          ),
        },
    );
  const move = (index: number, delta: number) => {
    const sections = [...draft.sections];
    [sections[index], sections[index + delta]] = [
      sections[index + delta],
      sections[index],
    ];
    setDraft({ ...draft, sections });
  };
  const save = (operation: "save" | "publish" | "reset" | "restore") =>
    action.run(async () => {
      await mutate("/storefront", {
        revision: state.revision,
        action: operation,
        ...(["save", "publish"].includes(operation)
          ? { config: homepageSchema.parse(draft) }
          : {}),
      });
      await resource.reload();
      setPending(null);
      setSuccess(
        operation === "save"
          ? "Draft tersimpan. Halaman publik belum berubah."
          : operation === "reset"
            ? "Draft dikembalikan ke template default."
            : "Homepage publik diperbarui.",
      );
    });
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">STOREFRONT</span>
          <h1>Homepage toko</h1>
          <p>
            Berlaku untuk bisnis ini. Produk unggulan mengikuti katalog outlet
            yang dipilih.
          </p>
        </div>
        <a
          className="button secondary"
          href={`/m/${state.catalog.outlet.slug}`}
          target="_blank"
          rel="noreferrer"
        >
          Buka halaman publik
        </a>
      </div>
      <ErrorMessage message={resource.error || action.error} />
      {success && (
        <p className="success" role="status">
          {success}
        </p>
      )}
      <div className="homepage-editor">
        <section className="panel">
          <h2>Bagian homepage</h2>
          <p>
            Versi publik: {state.publishedRevision}. Simpan draft atau
            publikasikan setelah memeriksa preview.
          </p>
          <fieldset disabled={action.busy} className="homepage-controls">
            <Field label="Template homepage">
              <select
                value={draft.template}
                onChange={(e) =>
                  setDraft(
                    defaultHomepage(
                      e.target.value as HomepageConfig["template"],
                    ),
                  )
                }
              >
                <option value="classic">Klasik</option>
                <option value="compact">Ringkas</option>
                <option value="showcase">Etalase</option>
              </select>
            </Field>
            <p className="muted">
              Memilih template mengganti draft lokal; simpan untuk
              menerapkannya.
            </p>
            {draft.sections.map((section, index) => (
              <details key={section.type} className="homepage-section-control">
                <summary>
                  {index + 1}. {homepageSectionLabels[section.type]}{" "}
                  {section.enabled ? "(aktif)" : "(nonaktif)"}
                </summary>
                <label className="option">
                  <input
                    type="checkbox"
                    checked={section.enabled}
                    onChange={(e) =>
                      change(index, { enabled: e.target.checked })
                    }
                  />
                  Tampilkan {homepageSectionLabels[section.type]}
                </label>
                <div className="actions">
                  <button
                    className="button secondary"
                    disabled={!index}
                    onClick={() => move(index, -1)}
                    aria-label={`Naikkan ${homepageSectionLabels[section.type]}`}
                  >
                    Naik
                  </button>
                  <button
                    className="button secondary"
                    disabled={index === draft.sections.length - 1}
                    onClick={() => move(index, 1)}
                    aria-label={`Turunkan ${homepageSectionLabels[section.type]}`}
                  >
                    Turun
                  </button>
                </div>
                <Field label={`Judul ${homepageSectionLabels[section.type]}`}>
                  <input
                    value={section.title}
                    maxLength={120}
                    onChange={(e) => change(index, { title: e.target.value })}
                    placeholder="Mengikuti identitas bisnis"
                  />
                </Field>
                <Field label={`Teks ${homepageSectionLabels[section.type]}`}>
                  <textarea
                    value={section.text}
                    maxLength={1000}
                    onChange={(e) => change(index, { text: e.target.value })}
                  />
                </Field>
                {["hero", "about"].includes(section.type) && (
                  <>
                    <ImageUploadField
                      label={`Gambar ${homepageSectionLabels[section.type]}`}
                      run={action.run}
                      onUploaded={(imageKey) => change(index, { imageKey })}
                    />
                    <button
                      className="button secondary"
                      onClick={() => change(index, { imageKey: null })}
                    >
                      Gunakan gambar default
                    </button>
                  </>
                )}
                {section.type === "featured" && (
                  <fieldset>
                    <legend>Produk unggulan (maksimal 12)</legend>
                    <button
                      className="button secondary"
                      onClick={() => change(index, { productIds: [] })}
                    >
                      Kosongkan produk unggulan
                    </button>
                    {state.catalog.items
                      .filter((i) =>
                        state.catalog.categories.some(
                          (c) => c.id === i.categoryId && c.active,
                        ),
                      )
                      .map((item) => (
                        <label className="option" key={item.id}>
                          <input
                            type="checkbox"
                            checked={section.productIds.includes(item.id)}
                            disabled={
                              !section.productIds.includes(item.id) &&
                              section.productIds.length >= 12
                            }
                            onChange={(e) =>
                              change(index, {
                                productIds: e.target.checked
                                  ? [...section.productIds, item.id]
                                  : section.productIds.filter(
                                      (id) => id !== item.id,
                                    ),
                              })
                            }
                          />
                          {item.name}
                        </label>
                      ))}
                  </fieldset>
                )}
              </details>
            ))}
            <div className="actions">
              <button className="button" onClick={() => void save("save")}>
                Simpan draft
              </button>
              <button className="button" onClick={() => setPending("publish")}>
                Publikasikan
              </button>
              <button
                className="button secondary"
                onClick={() => setPending("reset")}
              >
                Reset draft
              </button>
              <button
                className="button secondary"
                disabled={!state.canRestore}
                onClick={() => setPending("restore")}
              >
                Pulihkan publikasi sebelumnya
              </button>
            </div>
          </fieldset>
        </section>
        <section>
          <div className="panel actions">
            <button
              className="button secondary"
              aria-pressed={!mobile}
              onClick={() => setMobile(false)}
            >
              Desktop
            </button>
            <button
              className="button secondary"
              aria-pressed={mobile}
              onClick={() => setMobile(true)}
            >
              Mobile
            </button>
            <label className="option">
              <input
                type="checkbox"
                checked={showPublished}
                onChange={(e) => setShowPublished(e.target.checked)}
              />
              Preview versi publik
            </label>
          </div>
          <HomepagePreview config={showPublished ? state.published : draft} catalog={state.catalog} mobile={mobile} />
        </section>
      </div>
      {pending && (
        <Dialog
          label="Konfirmasi perubahan homepage"
          onClose={() => setPending(null)}
        >
          <p>
            {pending === "reset"
              ? "Ganti draft dengan template default? Versi publik tetap dipertahankan."
              : pending === "restore"
                ? "Pulihkan publikasi sebelumnya untuk seluruh outlet bisnis ini?"
                : "Publikasikan draft ini untuk seluruh outlet bisnis ini?"}
          </p>
          <ErrorMessage message={action.error} />
          <button
            className="button"
            disabled={action.busy}
            onClick={() => void save(pending)}
          >
            Konfirmasi perubahan
          </button>
        </Dialog>
      )}
    </>
  );
}
