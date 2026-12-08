"use client";
import {
  platformName,
  type Workspace,
  type StaffArea,
} from "@dineflow/contracts";
import type { LucideIcon } from "lucide-react";

import type { StaffIdentity } from "@dineflow/contracts";
import {
  ChefHat,
  ClipboardList,
  Coffee,
  Grid2X2,
  LayoutDashboard,
  LogOut,
  Receipt,
  Settings,
  ChartNoAxesCombined,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { mutate } from "../lib/api";
import { useResource } from "../lib/hooks";
import { Empty, ErrorMessage, Loading } from "./ui";
import { visibleNavigation, navigationGroup, routeEnabled } from "../lib/navigation";
import { IntentLink } from "./intent-link";
export type { StaffIdentity } from "@dineflow/contracts";
// Route groups mount separate shells. Retain only scroll coordinates for the
// current authorized context, never page content or persistent browser storage.
let sidebarPosition: { scope: string; top: number; left: number; navTop: number; navLeft: number } | null = null;
const nav: { href: string; label: string; icon: LucideIcon; area: StaffArea }[] = [
  { href: "/finance", label: "Dashboard cashflow", icon: LayoutDashboard, area: "finance" },
  { href: "/finance/transactions", label: "Transaksi keuangan", icon: Receipt, area: "finance" },
  { href: "/finance/accounts", label: "Akun keuangan", icon: Coffee, area: "finance" },
  { href: "/finance/transfers", label: "Transfer & pencairan", icon: Grid2X2, area: "finance" },
  { href: "/finance/reports", label: "Laporan cashflow", icon: ClipboardList, area: "finance" },
  { href: "/finance/consolidated", label: "Laporan gabungan", icon: ChartNoAxesCombined, area: "finance" },
  { href: "/pos", label: "Ruang kasir", icon: LayoutDashboard, area: "pos" },
  { href: "/pos/tables", label: "Meja (opsional)", icon: Grid2X2, area: "pos" },
  { href: "/kitchen", label: "Dapur", icon: ChefHat, area: "kitchen" },
  { href: "/pos/transactions", label: "Transaksi", icon: Receipt, area: "pos" },
  { href: "/admin", label: "Laporan POS", icon: ClipboardList, area: "admin" },
  { href: "/storefront", label: "Homepage toko", icon: Coffee, area: "admin" },
  { href: "/admin/menu", label: "Menu & kategori", icon: Coffee, area: "admin" },
  { href: "/business", label: "Identitas & modul", icon: Settings, area: "admin" },
];
export function StaffShell({ children }: { children: React.ReactNode }) {
  const { data: user, error, loading } = useResource<StaffIdentity>("/auth/me", true);
  const workspaces = useResource<Workspace[]>(user ? "/workspaces" : null);
  const path = usePathname();
  const router = useRouter();
  const sidebar = useRef<HTMLElement>(null);
  const navigation = useRef<HTMLElement>(null);
  const scope = user ? JSON.stringify([user.id, user.organizationId, user.outletId,
    user.role, user.permissions?.slice().sort(), user.accountScope, user.accountIds?.slice().sort(), user.organization?.modules.slice().sort()]) : "";
  const rememberPosition = () => {
    if (!scope || !sidebar.current || !navigation.current) return;
    sidebarPosition = { scope, top: sidebar.current.scrollTop, left: sidebar.current.scrollLeft,
      navTop: navigation.current.scrollTop, navLeft: navigation.current.scrollLeft };
  };
  useLayoutEffect(() => {
    if (!scope || loading) return;
    const saved = sidebarPosition?.scope === scope ? sidebarPosition : null;
    if (sidebar.current && navigation.current) {
      sidebar.current.scrollTop = saved?.top ?? 0;
      sidebar.current.scrollLeft = saved?.left ?? 0;
      navigation.current.scrollTop = saved?.navTop ?? 0;
      navigation.current.scrollLeft = saved?.navLeft ?? 0;
      rememberPosition();
    }
    return rememberPosition;
  }, [scope, loading]);
  useEffect(() => {
    if (error) router.replace("/staff/login");
  }, [error, router]);
  if (loading || !user) return <Loading />;
  return (
    <div className="staff-app flowbase-app">
      <aside className="sidebar" ref={sidebar} onScroll={rememberPosition}>
        <Link href="/" className="brand">
          <ChartNoAxesCombined /> {platformName}
          <span className="brand-dot">●</span>
        </Link>
        <div className="workspace-picker">
          <label className="field">
            <span>WORKSPACE / OUTLET</span>
            <select
              aria-label="Workspace aktif"
              value={user.outletId}
              onChange={async (e) => {
                try {
                  await mutate("/workspaces/switch", {
                    outletId: e.target.value,
                  });
                  window.location.assign("/workspaces");
                } catch {
                  window.location.reload();
                }
              }}
            >
              {workspaces.data?.map((w) => (
                <option key={w.outletId} value={w.outletId}>
                  {w.outlet.organization.name} / {w.outlet.name}
                </option>
              ))}
            </select>
          </label>
          <Link href="/workspaces">Kelola workspace</Link>
        </div>
        <nav ref={navigation} onScroll={rememberPosition}>
          {["Finance", "Sales", "Storefront", "Pengaturan"].map(group => {
            const items = nav.filter(n => navigationGroup(n.href) === group && visibleNavigation(user, n.href, n.area));
            return items.length ? <div className="nav-group" key={group}><span className="nav-group-label">{group}</span>{items.map(n => (
              <IntentLink user={user} key={n.href} className={path === n.href ? "active" : ""} href={n.href}><n.icon size={19} />{n.label}</IntentLink>
            ))}</div> : null;
          })}
        </nav>
        <div className="staff-profile">
          <div className="avatar">{user.name[0]}</div>
          <div>
            <strong>{user.name}</strong>
            <small>{user.role}</small>
          </div>
          <button
            className="icon-button"
            title="Keluar"
            onClick={async () => {
              await mutate("/auth/logout");
              window.location.assign("/staff/login");
            }}
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>
      <div className="staff-main">
        <header className="staff-top">
          <span>
            <strong>{user.organization?.name ?? user.outletName}</strong> /{" "}
            {user.outletName}
          </span>
          <span className="timezone">WIB · Indonesia</span>
        </header>
        <main>
          <ErrorMessage message={error} />
          {routeEnabled(user, path) ? children : <Empty>Modul ini tidak aktif atau akses tidak tersedia untuk workspace ini.</Empty>}
        </main>
      </div>
    </div>
  );
}
