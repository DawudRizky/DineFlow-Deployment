"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { businessDate, hasPermission, type StaffIdentity } from "@dineflow/contracts";
import { api } from "../lib/api";

const frequent = new Set(["/finance", "/finance/transactions", "/finance/accounts", "/pos", "/pos/tables", "/kitchen"]);
let busy = false;
let last = 0;
const warmed = new Map<string, number>();
export function IntentLink({ href, user, children, className }: {
  href: string; user: StaffIdentity; children: React.ReactNode; className?: string;
}) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const cancel = () => clearTimeout(timer.current);
  useEffect(() => cancel, []);
  const intent = () => {
    cancel();
    timer.current = setTimeout(() => {
      const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
      const key = `${user.id}:${user.organizationId}:${user.outletId}:${href}`;
      if (!frequent.has(href) || document.visibilityState !== "visible" ||
        !navigator.onLine || connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType ?? "") ||
        busy || Date.now() - last < 2000 || Date.now() - (warmed.get(key) ?? 0) < 30000) return;
      last = Date.now();
      warmed.set(key, last);
      if (warmed.size > 30) warmed.delete(warmed.keys().next().value!);
      router.prefetch(href);
      // Only one inexpensive data request, matching the destination's default query.
      if (href.startsWith("/finance") && hasPermission(user, "finance.read")) {
        const to = businessDate();
        const query = `from=${to.slice(0, 7)}-01&to=${to}`;
        const path = href === "/finance/transactions"
          ? `/finance/transactions?${query}&page=1&search=` : `/finance/summary?${query}`;
        busy = true;
        void api(path).catch(() => undefined).finally(() => { busy = false; });
      }
    }, 150);
  };
  return <Link href={href} className={className} prefetch={false}
    onMouseEnter={intent} onMouseLeave={cancel} onFocus={intent} onBlur={cancel}>{children}</Link>;
}
