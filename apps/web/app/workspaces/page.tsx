"use client";
import {
  canAccessArea,
  type StaffIdentity,
  type Workspace,
} from "@dineflow/contracts";
import Link from "next/link";
import { StaffShell } from "../../components/staff-shell";
import { Empty, ErrorMessage, Field, Loading } from "../../components/ui";
import { mutate } from "../../lib/api";
import { useAction, useResource } from "../../lib/hooks";
export default function Page() {
  const user = useResource<StaffIdentity>("/auth/me");
  const workspaces = useResource<Workspace[]>("/workspaces");
  const action = useAction();
  const destination =
    user.data?.role === "KITCHEN"
      ? "/kitchen"
      : user.data?.role === "CASHIER"
        ? "/pos"
        : "/finance";
  return (
    <StaffShell>
      <div className="page-heading">
        <div>
          <span className="eyebrow">WORKSPACE</span>
          <h1>Bisnis dan outlet Anda</h1>
          <p>
            Setiap workspace memiliki akses dan catatan keuangan tersendiri.
          </p>
        </div>
        <Link href={destination} className="button">
          Buka workspace aktif
        </Link>
      </div>
      <ErrorMessage message={workspaces.error || action.error} />
      {workspaces.loading ? (
        <Loading />
      ) : (
        <section className="panel">
          <h2>Pilih outlet</h2>
          {workspaces.data?.map((w) => (
            <div className="line-item" key={w.outletId}>
              <div>
                <strong>{w.outlet.organization.name}</strong>
                <p>
                  {w.outlet.name} / {w.role}
                </p>
              </div>
              <button
                className="button secondary"
                disabled={action.busy}
                onClick={() =>
                  void action.run(async () => {
                    await mutate("/workspaces/switch", {
                      outletId: w.outletId,
                    });
                    window.location.assign(
                      canAccessArea(w.role as StaffIdentity["role"], "finance")
                        ? "/finance"
                        : w.role === "KITCHEN"
                          ? "/kitchen"
                          : "/pos",
                    );
                  })
                }
              >
                {w.outletId === user.data?.outletId ? "Buka" : "Pilih"}
              </button>
            </div>
          ))}
          {!workspaces.data?.length && <Empty>Belum ada workspace.</Empty>}
        </section>
      )}
      <section className="panel">
        <h2>Buat bisnis baru</h2>
        <p>
          Mulai dengan cashflow. Modul kasir, QR, meja, dan dapur dapat
          diaktifkan kemudian.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void action.run(async () => {
              const outlet = await mutate<{ id: string }>("/workspaces", {
                name: f.get("name"),
                outletName: f.get("outletName"),
                slug: f.get("slug"),
                businessType: f.get("businessType"),
              });
              await mutate("/workspaces/switch", { outletId: outlet.id });
              window.location.assign("/onboarding");
            });
          }}
        >
          <div className="form-grid">
            <Field label="Nama bisnis">
              <input name="name" required maxLength={100} />
            </Field>
            <Field label="Jenis bisnis">
              <select name="businessType">
                {[
                  "GENERAL",
                  "RETAIL",
                  "BAKERY",
                  "CAFE",
                  "RESTAURANT",
                  "BARBERSHOP",
                  "LAUNDRY",
                  "SERVICE",
                  "ONLINE_SHOP",
                ].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </Field>
            <Field label="Nama outlet pertama">
              <input
                name="outletName"
                required
                maxLength={100}
                placeholder="Cabang utama"
              />
            </Field>
            <Field label="Slug outlet (unik)">
              <input
                name="slug"
                required
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                minLength={3}
                maxLength={60}
                placeholder="nama-usaha-utama"
              />
            </Field>
          </div>
          <p className="muted">Mata uang IDR dan zona waktu Asia/Jakarta.</p>
          <button className="button" disabled={action.busy}>
            Buat & atur akun keuangan
          </button>
        </form>
      </section>
      {user.data?.role === "OWNER" && (
        <section className="panel">
          <h2>Tambah cabang bisnis aktif</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void action.run(async () => {
                const outlet = await mutate<{ id: string }>(
                  "/workspaces/outlets",
                  { name: f.get("name"), slug: f.get("slug") },
                );
                await mutate("/workspaces/switch", { outletId: outlet.id });
                window.location.assign("/onboarding");
              });
            }}
          >
            <div className="form-grid">
              <Field label="Nama cabang">
                <input name="name" required maxLength={100} />
              </Field>
              <Field label="Slug unik">
                <input
                  name="slug"
                  required
                  pattern="[a-z0-9]+(-[a-z0-9]+)*"
                  minLength={3}
                  maxLength={60}
                />
              </Field>
            </div>
            <button className="button" disabled={action.busy}>
              Tambah cabang
            </button>
          </form>
        </section>
      )}
    </StaffShell>
  );
}
