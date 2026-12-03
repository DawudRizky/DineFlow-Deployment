"use client";
import { canAccessArea, type StaffArea } from "@dineflow/contracts";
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
  UtensilsCrossed,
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
  { href: "/admin", label: "Ringkasan", icon: ClipboardList, area: "admin" },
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
  const path = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (error) router.replace("/staff/login");
  }, [error, router]);
  if (loading || !user) return <Loading />;
  return (
    <div className="staff-app">
      <aside className="sidebar">
        <Link href="/" className="brand">
          <UtensilsCrossed /> DineFlow<span className="brand-dot">●</span>
        </Link>
        <span className="eyebrow sidebar-label">WORKSPACE</span>
        <nav>
          {nav
            .filter((n) => canAccessArea(user.role, n.area))
            .map((n) => (
              <Link
                key={n.href}
                className={
                  path === n.href ||
                  (n.href !== "/pos" &&
                    n.href !== "/admin" &&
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
          <span>Operasional outlet</span>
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
