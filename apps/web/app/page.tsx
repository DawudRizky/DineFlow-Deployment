import {
  ArrowUpRight,
  Building2,
  ChartNoAxesCombined,
  ShoppingBag,
} from "lucide-react";
import { platformName } from "@dineflow/contracts";
import Link from "next/link";
import { connection } from "next/server";
export default async function Home() {
  await connection();
  const outletSlug = process.env.CUSTOMER_OUTLET_SLUG?.trim() || "rumah-rasa";
  return (
    <main className="welcome flowbase-welcome">
      <div className="brand">
        <ChartNoAxesCombined /> {platformName}
        <span className="brand-dot">.</span>
      </div>
      <div className="welcome-content">
        <span className="eyebrow">SATU PLATFORM. BERBAGAI BISNIS.</span>
        <h1>
          Arus kas jelas.
          <br />
          <em>Usaha lebih terarah.</em>
        </h1>
        <p>
          Pantau uang masuk, kendalikan pengeluaran,
          <br />
          dan kelola setiap toko dalam workspace tersendiri.
        </p>
        <div className="welcome-links">
          <Link className="button" href="/staff/register">
            Mulai kelola bisnis <ArrowUpRight size={18} />
          </Link>
          <Link className="button secondary" href="/staff/login">
            Masuk ke workspace
          </Link>
        </div>
      </div>
      <div className="welcome-art">
        <div className="platform-preview">
          <span className="eyebrow">KENDALI KEUANGAN USAHA</span>
          <ChartNoAxesCombined size={76} strokeWidth={1} />
          <div className="line-item">
            <span>Keuangan</span>
            <strong>Cashflow & akun</strong>
          </div>
          <div className="line-item">
            <span>Identitas</span>
            <strong>Sesuai brand Anda</strong>
          </div>
          <div className="line-item">
            <span>Akses</span>
            <strong>Terpisah per toko</strong>
          </div>
          <div className="line-item">
            <span>Operasional</span>
            <strong>Modul sesuai kebutuhan</strong>
          </div>
        </div>
      </div>
      <footer>
        <span>{platformName} / Visibilitas keuangan untuk setiap bisnis.</span>
        <div className="inline-form">
          <Link href={`/m/${encodeURIComponent(outletSlug)}`}>
            <ShoppingBag size={16} /> Menu toko
          </Link>
          <Link className="staff-footer-link" href="/staff/login">
            <Building2 size={16} /> Workspace bisnis
          </Link>
        </div>
      </footer>
    </main>
  );
}
