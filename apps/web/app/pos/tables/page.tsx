"use client";
import { joinCodeHours, Table, Catalog } from "@dineflow/contracts";
import { Grid2X2, Plus, QrCode } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Badge, ErrorMessage, Loading } from "../../../components/ui";
import { mutate } from "../../../lib/api";
import { useAction, useResource } from "../../../lib/hooks";
export default function Tables() {
  const r = useResource<Table[]>("/pos/tables", true);
  const a = useAction(r.reload);
  const catalog = useResource<Catalog>("/pos/catalog");
  const [opened, setOpened] = useState<{
    session: { id: string };
    code: string;
  } | null>(null);
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">MEJA & SESI</span>
          <h1>Ruang untuk setiap cerita.</h1>
          <p>
            Pelanggan cukup scan QR meja. Kasir juga dapat membuka meja bila
            diperlukan.
          </p>
        </div>
      </div>
      <ErrorMessage message={r.error || a.error} />
      {opened && (
        <div className="success" role="status">
          <QrCode />{" "}
          {catalog.data?.outlet.convenienceMode === false ? (
            <>
              Kode meja: <strong className="join-code">{opened.code}</strong>
            </>
          ) : (
            "Meja siap digunakan."
          )}
          <Link href={`/pos/tables/${opened.session.id}`}>Buka sesi meja</Link>
          {catalog.data?.outlet.convenienceMode === false && (
            <span>
              Berikan kode ini kepada pelanggan. Berlaku {joinCodeHours} jam.
            </span>
          )}
        </div>
      )}
      {r.loading ? (
        <Loading />
      ) : (
        <div className="table-grid">
          {r.data?.map((t) => {
            const session = t.sessions[0];
            const paid = session?.bills.some((b) => b.status === "PAID");
            return (
              <article
                className={`panel table-card ${session ? "occupied" : ""}`}
                key={t.id}
              >
                <Grid2X2 size={28} />
                <h2>Meja {t.label}</h2>
                {session ? (
                  <>
                    <Badge status={session.status} />
                    {paid && (
                      <p>Sudah bayar · penyajian/penutupan belum selesai</p>
                    )}
                    <Link
                      className="button secondary wide"
                      href={`/pos/tables/${session.id}`}
                    >
                      Kelola meja
                    </Link>
                  </>
                ) : (
                  <>
                    <span className="badge available">Tersedia</span>
                    <button
                      className="button wide"
                      disabled={a.busy}
                      onClick={() =>
                        void a.run(async () =>
                          setOpened(
                            await mutate("/pos/tables/" + t.id + "/sessions"),
                          ),
                        )
                      }
                    >
                      <Plus size={16} /> Buka meja
                    </button>
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
