"use client";
import { tableLimits, type StaffIdentity, type Workspace, type Table } from "@dineflow/contracts";
import { useEffect, useRef, useState } from "react";
import { ErrorMessage, Field, Loading } from "../../../components/ui";
import { api, mutate } from "../../../lib/api";
import { useAction, useResource } from "../../../lib/hooks";
export default function TablesAdmin() {
  const r = useResource<Table[]>("/pos/tables");
  const identity = useResource<StaffIdentity>("/auth/me");
  const workspaces = useResource<Workspace[]>(identity.data ? "/workspaces" : null);
  const outlet = workspaces.data?.find(w => w.outletId === identity.data?.outletId)?.outlet;
  const a = useAction(r.reload);
  const [label, setLabel] = useState("");
  const [editing, setEditing] = useState("");
  const qrAction = useAction();
  const scope = JSON.stringify([outlet?.id, r.data?.map(t => [t.id, t.label, t.token])]);
  const [batch, setBatch] = useState<{ scope: string; codes: {
    url: string;
    image: string;
    label: string;
    isTable: boolean;
  }[] } | null>(null);
  const activeBatch = batch?.scope === scope ? batch : null;
  if (batch && !activeBatch) setBatch(null);
  const generation = useRef<AbortController | null>(null);
  useEffect(() => () => {
    generation.current?.abort();
  }, [scope]);
  useEffect(() => () => {
    activeBatch?.codes.forEach((code) => URL.revokeObjectURL(code.image));
  }, [activeBatch]);
  async function show(tables?: Table[]) {
    if (!outlet) return;
    await qrAction.run(async () => {
      const controller = new AbortController();
      generation.current = controller;
      const { signal } = controller;
      const QRCode = (await import("qrcode")).default;
      const canvas = document.createElement("canvas");
      const images = [];
      for (const t of tables ?? [undefined]) {
        if (signal.aborted) return;
        const url = `${location.origin}/m/${outlet.slug}${t ? `/t/${t.token}` : ""}#catalog`;
        await QRCode.toCanvas(canvas, url, { width: 600, margin: 3 });
        const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
        if (!png) throw new Error("Gambar QR tidak dapat dibuat");
        images.push({ url, label: t?.label ?? "toko", isTable: !!t, png });
      }
      if (signal.aborted) return;
      setBatch({
        scope,
        codes: images.map(({ png, ...code }) => ({ ...code, image: URL.createObjectURL(png) })),
      });
    });
  }
  const codes = activeBatch?.codes ?? [];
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
      <ErrorMessage message={r.error || identity.error || workspaces.error || a.error || qrAction.error} />
      <section className="panel">
        <h2>Satu link pemesanan toko</h2>
        <p>
          Bagikan /m/{outlet?.slug}. Pelanggan memilih bawa pulang atau
          meja tanpa QR berbeda.
        </p>
        <div className="actions">
          <button
            className="button"
            disabled={!outlet || qrAction.busy}
            onClick={() => void show()}
          >
            Lihat QR toko
          </button>
          {outlet && (
            <a
              className="button secondary"
              target="_blank"
              rel="noreferrer"
              href={"/m/" + outlet.slug}
            >
              Buka menu toko
            </a>
          )}
        </div>
      </section>
      <section className="panel">
        <div className="actions">
          <button className="button" disabled={!outlet || !r.data?.length || qrAction.busy} onClick={() => void show(r.data!)}>
            {qrAction.busy ? "Menyiapkan QR..." : "Generate QR semua meja"}
          </button>
        </div>
        <p>QR langsung menuju meja masing-masing. Unduh per meja atau cetak semua sekaligus.</p>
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
                  onClick={() => void show([t])}
                  disabled={!outlet || qrAction.busy}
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
      {codes.length > 0 && (
        <section className="panel qr-preview qr-batch" aria-label="Hasil generate QR">
          <div className="actions">
            <button className="button" onClick={() => window.print()}>Cetak semua QR</button>
            <button className="text-button" onClick={() => setBatch(null)}>Tutup</button>
          </div>
          {["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) && <p className="qr-local-note">QR memakai localhost. Agar bisa dipindai dari HP, buka aplikasi memakai IP LAN atau domain sebelum generate QR.</p>}
          <div className="qr-sheet">
          {codes.map(qr => <article className="qr-card" key={qr.url}>
          <h2>
            {outlet?.name} · {qr.isTable ? `Meja ${qr.label}` : "Menu toko"}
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
              download={`${outlet?.slug}-${qr.isTable ? "meja-" : ""}${qr.label.replace(/[^a-zA-Z0-9_-]/g, "_")}.png`}
              href={qr.image}
            >
              Unduh QR {qr.isTable ? `meja ${qr.label}` : "toko"}
            </a>
            <button className="button secondary" onClick={() => window.print()}>
              Cetak QR
            </button>
          </div>
          </article>)}
          </div>
        </section>
      )}
    </>
  );
}
