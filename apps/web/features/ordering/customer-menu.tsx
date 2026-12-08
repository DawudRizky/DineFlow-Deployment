"use client";
import {
  joinCodePolicy,
  locationLabel,
  Catalog,
} from "@dineflow/contracts";
import { MapPin } from "lucide-react";
import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { ErrorMessage, Field, Loading } from "../../components/ui";
import dynamic from "next/dynamic";
const CatalogOrder = dynamic(() => import("./catalog-order").then(m => m.CatalogOrder), { loading: Loading });
import { HomepageRenderer } from "../storefront/homepage-renderer";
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
  const positioned = useRef(false);
  const positionMenu = useCallback(() => {
    if (positioned.current || (!token && location.hash !== "#catalog")) return;
    const catalog = document.getElementById("catalog");
    if (!catalog) return;
    catalog.scrollIntoView({ block: "start", behavior: "instant" });
    positioned.current = true;
  }, [token]);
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
      <HomepageRenderer config={c.homepage} catalog={c} headerExtra={c.orderingEnabled !== false && <span className="table-chip"><MapPin size={16} /> {locationLabel(table)}</span>}
        catalogSlot={c.orderingEnabled !== false ? <>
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
        onReady={positionMenu}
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
        </> : undefined} />
    </main>
  );
}
