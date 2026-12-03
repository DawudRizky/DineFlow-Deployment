"use client";
import { tableLimits, Catalog, Table } from "@dineflow/contracts";
import QRCode from "qrcode";
import { useState } from "react";
import { ErrorMessage, Field, Loading } from "../../../components/ui";
import { api, mutate } from "../../../lib/api";
import { useAction, useResource } from "../../../lib/hooks";
export default function TablesAdmin() {
  const r = useResource<Table[]>("/pos/tables");
  const cat = useResource<Catalog>("/pos/catalog");
  const a = useAction(r.reload);
  const [label, setLabel] = useState("");
  const [editing, setEditing] = useState("");
  const [qr, setQr] = useState<{
    url: string;
    image: string;
    label: string;
    isTable: boolean;
  } | null>(null);
  async function show(t?: Table) {
    const url = `${location.origin}/m/${cat.data!.outlet.slug}${t ? `/t/${t.token}` : ""}`;
    setQr({
      url,
      label: t?.label ?? "toko",
      isTable: !!t,
      image: await QRCode.toDataURL(url, { width: 600, margin: 3 }),
    });
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">QR & MEJA OPSIONAL</span>
          <h1>Satu toko, banyak cara memesan.</h1>
          <p>
            Bagikan satu link toko. Pelanggan memilih bawa pulang atau nomor
            meja sendiri.
          </p>
        </div>
      </div>
      <ErrorMessage message={r.error || a.error} />
      <section className="panel">
        <h2>Satu link pemesanan toko</h2>
        <p>
          Bagikan /m/{cat.data?.outlet.slug}. Pelanggan memilih bawa pulang atau
          meja tanpa QR berbeda.
        </p>
        <div className="actions">
          <button
            className="button"
            disabled={!cat.data}
            onClick={() => void show()}
          >
            Lihat QR toko
          </button>
          {cat.data && (
            <a
              className="button secondary"
              target="_blank"
              rel="noreferrer"
              href={"/m/" + cat.data.outlet.slug}
            >
              Buka menu toko
            </a>
          )}
        </div>
      </section>
      <section className="panel">
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            void a.run(async () => {
              await api(`/admin/tables${editing ? `/${editing}` : ""}`, {
                method: editing ? "PATCH" : "POST",
                body: { label },
              });
              setLabel("");
              setEditing("");
            });
          }}
        >
          <Field label="Label / nomor meja">
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              required
              maxLength={tableLimits.label}
            />
          </Field>
          <button className="button" disabled={a.busy}>
            {editing ? "Simpan" : "Tambah meja"}
          </button>
          {editing && (
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setEditing("");
                setLabel("");
              }}
            >
              Batal
            </button>
          )}
        </form>
      </section>
      {r.loading ? (
        <Loading />
      ) : (
        <div className="table-grid">
          {r.data?.map((t) => (
            <section className="panel" key={t.id}>
              <h2>Meja {t.label}</h2>
              <div className="actions">
                <button
                  className="button"
                  onClick={() => void show(t)}
                  disabled={!cat.data}
                >
                  Lihat QR
                </button>
                <button
                  className="button secondary"
                  onClick={() => {
                    setEditing(t.id);
                    setLabel(t.label);
                  }}
                >
                  Edit
                </button>
                <button
                  className="text-button"
                  disabled={a.busy}
                  onClick={() =>
                    void a.run(() => mutate(`/admin/tables/${t.id}/rotate`))
                  }
                >
                  Ganti token QR
                </button>
                <button
                  className="text-button danger-text"
                  disabled={a.busy || !!t.sessions.length}
                  onClick={() =>
                    void a.run(() =>
                      api(`/admin/tables/${t.id}`, { method: "DELETE" }),
                    )
                  }
                >
                  Arsipkan
                </button>
              </div>
            </section>
          ))}
        </div>
      )}
      {qr && (
        <section className="panel qr-preview">
          <h2>
            {cat.data?.outlet.name} · Meja {qr.label}
          </h2>
          <img
            src={qr.image}
            alt={
              qr.isTable ? `QR pemesanan meja ${qr.label}` : "QR pemesanan toko"
            }
          />
          <p>Pindai untuk melihat menu dan memesan.</p>
          <a href={qr.url} target="_blank" rel="noreferrer">
            {qr.isTable ? "Buka menu meja" : "Buka menu toko"}
          </a>
          <div className="actions">
            <a
              className="button"
              download={`${qr.isTable ? "meja-" : ""}${qr.label}.png`}
              href={qr.image}
            >
              Unduh QR
            </a>
            <button className="button secondary" onClick={() => window.print()}>
              Cetak QR
            </button>
            <button className="text-button" onClick={() => setQr(null)}>
              Tutup
            </button>
          </div>
        </section>
      )}
    </>
  );
}
