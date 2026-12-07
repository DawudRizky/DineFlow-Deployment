"use client";
import {
  platformName,
  type Workspace,
  canAccessArea,
  hasPermission,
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
  Users,
  ChartNoAxesCombined,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { mutate } from "../lib/api";
import { useResource } from "../lib/hooks";
import { ErrorMessage, Loading } from "./ui";
export type { StaffIdentity } from "@dineflow/contracts";
const nav: {
  href: string;
  label: string;
  icon: LucideIcon;
  area: StaffArea;
}[] = [
  {
    href: "/onboarding",
    label: "Panduan setup",
    icon: ClipboardList,
    area: "admin",
  },
  {
    href: "/finance",
    label: "Dashboard cashflow",
    icon: LayoutDashboard,
    area: "finance",
  },
  {
    href: "/finance/transactions",
    label: "Transaksi keuangan",
    icon: Receipt,
    area: "finance",
  },
  {
    href: "/finance/accounts",
    label: "Akun keuangan",
    icon: Coffee,
    area: "finance",
  },
  {
    href: "/finance/categories",
    label: "Kategori",
    icon: ClipboardList,
    area: "finance",
  },
  {
    href: "/finance/transfers",
    label: "Transfer & pencairan",
    icon: Grid2X2,
    area: "finance",
  },
  {
    href: "/finance/reports",
    label: "Laporan cashflow",
    icon: ClipboardList,
    area: "finance",
  },
  {
    href: "/finance/consolidated",
    label: "Laporan gabungan",
    icon: ChartNoAxesCombined,
    area: "finance",
  },
  {
    href: "/business",
    label: "Identitas & modul",
    icon: Settings,
    area: "admin",
  },
  {
    href: "/pos",
    label: "Ruang kasir",
    icon: LayoutDashboard,
    area: "pos",
  },
  {
    href: "/pos/tables",
    label: "Meja (opsional)",
    icon: Grid2X2,
    area: "pos",
  },
  {
    href: "/kitchen",
    label: "Dapur",
    icon: ChefHat,
    area: "kitchen",
  },
  {
    href: "/pos/transactions",
    label: "Transaksi",
    icon: Receipt,
    area: "pos",
  },
  { href: "/admin", label: "Laporan POS", icon: ClipboardList, area: "admin" },
  {
    href: "/admin/menu",
    label: "Menu & kategori",
    icon: Coffee,
    area: "admin",
  },
  {
    href: "/admin/tables",
    label: "QR & meja",
    icon: Grid2X2,
    area: "admin",
  },
  { href: "/admin/staff", label: "Tim & akses", icon: Users, area: "admin" },
  {
    href: "/admin/settings",
    label: "Pengaturan",
    icon: Settings,
    area: "admin",
  },
];
export function StaffShell({ children }: { children: React.ReactNode }) {
  const { data: user, error, loading } = useResource<StaffIdentity>("/auth/me");
  const workspaces = useResource<Workspace[]>("/workspaces");
  const path = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (error) router.replace("/staff/login");
  }, [error, router]);
  if (loading || !user) return <Loading />;
  return (
    <div className="staff-app flowbase-app">
      <aside className="sidebar">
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
        <nav>
          {nav
            .filter((n) => {
              if (!canAccessArea(user.role, n.area)) return false;
              if (n.area === "finance" && !hasPermission(user, "finance.read"))
                return false;
              const modules = user.organization?.modules ?? [];
              if (n.href === "/kitchen") return modules.includes("KITCHEN");
              if (n.href.includes("tables")) return modules.includes("TABLES");
              if (
                n.href === "/admin" ||
                n.href.startsWith("/pos") ||
                n.href === "/admin/menu"
              )
                return modules.includes("POS");
              return true;
            })
            .map((n) => (
              <Link
                key={n.href}
                className={
                  path === n.href ||
                  (n.href !== "/pos" &&
                    n.href !== "/admin" &&
                    n.href !== "/finance" &&
                    path.startsWith(n.href))
                    ? "active"
                    : ""
                }
                href={n.href}
              >
                <n.icon size={19} />
                {n.label}
              </Link>
            ))}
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
              router.push("/staff/login");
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
          {children}
        </main>
      </div>
    </div>
  );
}
