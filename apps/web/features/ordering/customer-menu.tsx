"use client";
import {
  platformName,
  joinCodePolicy,
  locationLabel,
  Catalog,
} from "@dineflow/contracts";
import { MapPin, ReceiptText, Sparkles, Store } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ErrorMessage, Field, Loading } from "../../components/ui";
import { CatalogOrder } from "./catalog-order";
import {
  customerMenuPath,
  joinCustomerTarget,
  type CustomerTarget,
} from "./customer-access";
import { useAction, useResource } from "../../lib/hooks";
export function CustomerMenu({
  slug,
  tableToken: token,
  initialTableLabel = "",
}: {
  slug: string;
  tableToken?: string;
  initialTableLabel?: string;
}) {
  const [selectedTableLabel, setSelectedTableLabel] =
    useState(initialTableLabel);
  const target: CustomerTarget = token
    ? { slug, tableToken: token }
    : { slug, tableLabel: selectedTableLabel || undefined };
  const resource = useResource<Catalog>(customerMenuPath(target), true);
  const action = useAction(resource.reload);
  const [orderToken, setOrderToken] = useState("");
  if (resource.loading) return <Loading />;
  if (!resource.data)
    return (
      <main className="guest-error">
        <h1>Menu belum ditemukan.</h1>
        <ErrorMessage message={resource.error} />
        <p>Periksa alamat toko dan nomor meja.</p>
        <Link href={"/m/" + slug}>Buka menu toko</Link>
      </main>
    );
  const c = resource.data;
  const table = token
    ? c.table
    : c.tables?.find((option) => option.label === selectedTableLabel);
  const contextReady = !!token || (c.table?.label ?? "") === selectedTableLabel;
  // Preserve existing QR draft keys; the shared entry scopes drafts by table ID.
  const scope = token
    ? `${slug}:${token}`
    : table
      ? `${slug}:table:${table.id}`
      : `${slug}:takeaway`;
  return (
    <main
      className={`guest theme-${c.outlet.theme}`}
      style={{ borderTop: `5px solid ${c.outlet.primaryColor || "#245c48"}` }}
    >
      <header className="guest-header">
        <Link href="/" className="brand">
          {c.outlet.logoKey ? (
            <img
              className="outlet-logo"
              src={`/uploads/${c.outlet.logoKey}`}
              alt=""
            />
          ) : (
            <Store size={24} />
          )}
          {c.outlet.name}
          <span className="brand-dot">●</span>
        </Link>
        <div>
          <Link href={`/m/${slug}/orders`}>
            <ReceiptText size={17} /> Pesananku
          </Link>
          <span className="table-chip">
            <MapPin size={16} /> {locationLabel(table)}
          </span>
        </div>
      </header>
      <section className="join-banner fulfillment-picker">
        <div>
          <strong>Pilih cara menerima pesanan</strong>
          <p>Bawa pulang atau pilih nomor meja Anda.</p>
        </div>
        {token ? (
          <Link className="button secondary" href={"/m/" + slug}>
            Ganti meja / bawa pulang
          </Link>
        ) : (
          <Field label="Cara menerima pesanan">
            <select
              value={selectedTableLabel}
              onChange={(event) => {
                setSelectedTableLabel(event.target.value);
                setOrderToken("");
                const url = new URL(window.location.href);
                if (event.target.value)
                  url.searchParams.set("table", event.target.value);
                else url.searchParams.delete("table");
                window.history.replaceState(null, "", url);
              }}
            >
              <option value="">Bawa pulang</option>
              {c.tables?.map((option) => (
                <option key={option.id} value={option.label}>
                  Meja {option.label}
                </option>
              ))}
            </select>
          </Field>
        )}
      </section>
      <section className="menu-hero">
        <div>
          <span className="eyebrow">
            <span className="tiny-line" />{" "}
            {c.outlet.tagline || "SELAMAT DATANG"}
          </span>
          <h1>{c.outlet.name}</h1>
          <p>
            {c.outlet.description || "Temukan pilihan produk dan layanan kami."}
          </p>
          <span className="hero-note">
            <Sparkles size={15} />{" "}
            {c.outlet.tagline || "Pilihan untuk kebutuhan Anda"}
          </span>
        </div>
        <div className="hero-illustration">
          {c.outlet.coverKey ? (
            <img src={`/uploads/${c.outlet.coverKey}`} alt={c.outlet.name} />
          ) : (
            <Store size={96} aria-hidden="true" />
          )}
        </div>
      </section>
      {contextReady && c.sessionStatus === "BILLING" && (
        <p className="success">
          Tagihan sedang diproses. Pemesanan baru dihentikan sementara; silakan
          hubungi kasir.
        </p>
      )}
      {table && contextReady && !c.outlet.convenienceMode && !c.joined && (
        <section className="join-banner">
          <div>
            <strong>Sudah duduk nyaman?</strong>
            <p>Minta kode meja ke staf untuk mulai memesan.</p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const code =
                new FormData(e.currentTarget).get("code") ?? undefined;
              void action.run(() =>
                joinCustomerTarget(
                  token ? target : { slug, tableId: table?.id },
                  typeof code === "string" ? code : undefined,
                ),
              );
            }}
          >
            {!c.outlet.convenienceMode && (
              <Field label="Kode meja">
                <input
                  name="code"
                  inputMode="numeric"
                  placeholder={`${joinCodePolicy.digits} digit kode`}
                  maxLength={joinCodePolicy.maxLength}
                  required
                />
              </Field>
            )}
            <button className="button" disabled={action.busy}>
              Mulai pesan
            </button>
          </form>
          <ErrorMessage message={action.error} />
        </section>
      )}
      {orderToken && (
        <div className="success" role="status">
          Pesanan terkirim!{" "}
          <Link href={`/m/${slug}/orders/${orderToken}`}>
            Lihat status pesanan
          </Link>
        </div>
      )}
      <ErrorMessage message={resource.error} />
      <CatalogOrder
        catalog={c}
        key={scope}
        scope={scope}
        fulfillmentLabel={locationLabel(table)}
        canOrder={
          contextReady &&
          c.sessionStatus !== "BILLING" &&
          (!table ||
            c.outlet.convenienceMode ||
            (c.joined && c.sessionStatus === "OPEN"))
        }
        beforeSubmit={async () => {
          if (!table || c.outlet.convenienceMode)
            return joinCustomerTarget(
              token ? target : { slug, tableId: table?.id },
            );
          return c.sessionId;
        }}
        onOrdered={(o) => setOrderToken(o.publicToken)}
      />
      <footer className="guest-footer">
        <span className="brand">{platformName}</span>
        <span>{c.outlet.tagline || c.outlet.name}</span>
      </footer>
    </main>
  );
}
