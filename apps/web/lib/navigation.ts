import {
  canAccessArea,
  hasPermission,
  storefrontEnabled,
  type StaffArea,
  type StaffIdentity,
} from "@dineflow/contracts";
export function routeEnabled(user: StaffIdentity, href: string) {
  const modules = user.organization?.modules ?? [];
  if (href.startsWith("/storefront"))
    return user.role === "OWNER" && storefrontEnabled(modules);
  if (href.startsWith("/admin/menu"))
    return modules.includes("POS") || storefrontEnabled(modules);
  if (href === "/pos/tables" || href.startsWith("/admin/tables"))
    return modules.includes("TABLES");
  if (href.startsWith("/kitchen")) return modules.includes("KITCHEN");
  if (
    href === "/admin" ||
    href.startsWith("/pos")
  )
    return modules.includes("POS");
  if (href.startsWith("/finance")) return hasPermission(user, "finance.read");
  return true;
}
export function visibleNavigation(
  user: StaffIdentity,
  href: string,
  area: StaffArea,
) {
  return canAccessArea(user.role, area) && routeEnabled(user, href);
}
export function navigationGroup(href: string) {
  if (href.startsWith("/finance")) return "Finance";
  if (href === "/storefront" || href === "/admin/menu") return "Storefront";
  if (href === "/business") return "Pengaturan";
  return "Sales";
}
