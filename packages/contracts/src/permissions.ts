import { z } from "zod";
import type { Role } from "./workflow";
export const permissionLabels = {
  "finance.read": "Lihat saldo, jurnal, dan laporan cashflow",
  "transaction.create": "Catat pemasukan, pengeluaran, dan saldo awal",
  "transaction.transfer": "Transfer antar akun",
  "settlement.manage": "Cairkan dana tertunda",
  "transaction.reverse": "Balikkan jurnal manual",
  "account.create": "Buat akun keuangan",
  "account.update": "Ubah dan arsipkan akun",
  "category.manage": "Kelola kategori keuangan",
  "payment.mapping.manage": "Atur akun penerimaan POS",
  "report.export": "Ekspor cashflow CSV",
  "pos.pay": "Terima pembayaran POS",
  "pos.refund": "Catat refund pembayaran POS",
  "attachment.read": "Unduh bukti transaksi privat",
  "attachment.create": "Lampirkan bukti transaksi privat",
} as const;
export type Permission = keyof typeof permissionLabels;
export const permissions = Object.keys(permissionLabels) as [
  Permission,
  ...Permission[],
];
export const globalFinancePermissions: Permission[] = [
  "account.create",
  "category.manage",
  "payment.mapping.manage",
];
export function rolePermissions(role: string): Permission[] {
  if (role === "OWNER") return [...permissions];
  if (role === "MANAGER" || role === "FINANCE")
    return permissions.filter((p) => p !== "pos.pay");
  if (role === "VIEWER")
    return ["finance.read", "report.export", "attachment.read"];
  if (role === "CASHIER") return ["pos.pay"];
  return [];
}
export interface AccessPolicy {
  permissions: Permission[];
  accountScope: "ALL" | "SELECTED";
  accountIds: string[];
}
export function effectiveAccess(m: {
  role: string;
  customPermissions?: boolean;
  permissions?: string[];
  accountScope?: string;
  accountIds?: string[];
}): AccessPolicy {
  if (m.role === "OWNER")
    return {
      permissions: [...permissions],
      accountScope: "ALL",
      accountIds: [],
    };
  const defaults = rolePermissions(m.role);
  const selected = m.accountScope === "SELECTED";
  let result = defaults.filter(
    (p) => !m.customPermissions || m.permissions?.includes(p),
  );
  if (selected)
    result = result.filter((p) => !globalFinancePermissions.includes(p));
  if (!result.includes("finance.read"))
    result = result.filter((p) => p === "pos.pay");
  if (!result.includes("attachment.read"))
    result = result.filter((p) => p !== "attachment.create");
  return {
    permissions: result,
    accountScope: selected ? "SELECTED" : "ALL",
    accountIds: selected ? [...(m.accountIds ?? [])] : [],
  };
}
export function hasPermission(
  user: { role: Role; permissions?: Permission[] } | null | undefined,
  permission: Permission,
) {
  return (
    !!user &&
    (user.permissions ?? rolePermissions(user.role)).includes(permission)
  );
}
const accessSettingsObject = z
  .object({
    revision: z.number().int().nonnegative(),
    customPermissions: z.boolean(),
    permissions: z
      .array(z.enum(permissions))
      .max(permissions.length)
      .refine((v) => new Set(v).size === v.length),
    accountScope: z.enum(["ALL", "SELECTED"]),
    accountIds: z
      .array(z.string().uuid())
      .max(100)
      .refine((v) => new Set(v).size === v.length),
  })
  .strict();
export const accessSettingsSchema = accessSettingsObject.superRefine(
  (v, ctx) => {
    if (
      v.customPermissions &&
      v.permissions.includes("attachment.create") &&
      !v.permissions.includes("attachment.read")
    )
      ctx.addIssue({
        code: "custom",
        message: "Izin lampiran memerlukan izin unduh bukti",
      });
    if (v.accountScope === "ALL" && v.accountIds.length)
      ctx.addIssue({
        code: "custom",
        message: "Cakupan semua akun tidak menerima daftar akun",
      });
    if (
      v.customPermissions &&
      v.accountScope === "SELECTED" &&
      v.permissions.some((p) => globalFinancePermissions.includes(p))
    )
      ctx.addIssue({
        code: "custom",
        message: "Pengaturan seluruh outlet memerlukan cakupan semua akun",
      });
    if (
      v.customPermissions &&
      v.permissions.some((p) => p !== "pos.pay" && p !== "finance.read") &&
      !v.permissions.includes("finance.read")
    )
      ctx.addIssue({
        code: "custom",
        message: "Aktifkan akses lihat keuangan terlebih dahulu",
      });
  },
);
export const invitationAccessSchema = accessSettingsObject
  .omit({ revision: true })
  .superRefine((v, ctx) => {
    const result = accessSettingsSchema.safeParse({ ...v, revision: 0 });
    if (!result.success)
      for (const issue of result.error.issues)
        ctx.addIssue({
          code: "custom",
          message: issue.message,
          path: issue.path,
        });
  });
export interface MemberAccessView {
  id: string;
  role: string;
  active: boolean;
  customPermissions: boolean;
  permissions: Permission[];
  accountScope: "ALL" | "SELECTED";
  accountIds: string[];
  revision: number;
  user: { id: string; name: string; email: string };
}
