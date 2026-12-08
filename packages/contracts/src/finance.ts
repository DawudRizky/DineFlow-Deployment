import { z } from "zod";
import { paymentMethods, type PaymentMethod } from "./payments";
export const platformName =
  process.env.NEXT_PUBLIC_PLATFORM_NAME?.trim() || "Flowbase";
export const moduleNames = ["POS", "QR_ORDERING", "TABLES", "KITCHEN", "STOREFRONT"] as const;
export type BusinessModule = (typeof moduleNames)[number];
export const moduleLabels: Record<BusinessModule, string> = {
  POS: "Kasir / POS",
  QR_ORDERING: "Pemesanan QR",
  TABLES: "Meja",
  KITCHEN: "Dapur",
  STOREFRONT: "Katalog & homepage publik",
};
export const moduleConfigSchema = z
  .array(z.enum(moduleNames))
  .refine(
    (v) => !v.some((m) => ["QR_ORDERING", "TABLES", "KITCHEN"].includes(m)) || v.includes("POS"),
    "Modul operasional memerlukan POS",
  );
export function toggleBusinessModule(current: BusinessModule[], module: BusinessModule, enabled: boolean): BusinessModule[] {
  if (!enabled) return module === "POS" ? current.filter(m => m === "STOREFRONT") : current.filter(m => m !== module);
  const dependencies: BusinessModule[] = module === "POS" || module === "STOREFRONT" ? [] : ["POS"];
  return [...new Set([...current, ...dependencies, module])];
}
export const financeRoles = ["OWNER", "MANAGER", "FINANCE", "VIEWER"] as const;
export const financeWriters = ["OWNER", "MANAGER", "FINANCE"] as const;
export const brandingSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    tagline: z.string().trim().max(180),
    description: z.string().max(1000),
    logoKey: z
      .string()
      .regex(/^[a-zA-Z0-9._-]+$/)
      .nullable(),
    coverKey: z
      .string()
      .regex(/^[a-zA-Z0-9._-]+$/)
      .nullable(),
    primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    secondaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    businessType: z.string().trim().min(1).max(50),
    modules: moduleConfigSchema,
  })
  .strict();
export type Branding = z.infer<typeof brandingSchema>;
export const businessSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    outletName: z.string().trim().min(1).max(100),
    slug: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .min(3)
      .max(60),
    businessType: z.string().trim().min(1).max(50),
  })
  .strict();
export const accountTypes = ["CASH", "BANK", "WALLET", "CLEARING"] as const;
const accountTypeLabels: Record<(typeof accountTypes)[number], string> = {
  CASH: "Kas tunai",
  BANK: "Rekening bank",
  WALLET: "Dompet digital",
  CLEARING: "Dana tertunda",
};
export const accountTypeLabel = (type: string) =>
  accountTypeLabels[type as (typeof accountTypes)[number]] ?? type;
export const accountSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    type: z.enum(accountTypes),
  })
  .strict();
export const classifications = [
  "OPENING",
  "SALES",
  "INCOME",
  "EXPENSE",
  "CAPITAL",
  "WITHDRAWAL",
  "LOAN",
  "REPAYMENT",
  "TRANSFER",
  "FEE",
  "SETTLEMENT",
] as const;
export const classificationLabels: Record<string, string> = {
  OPENING: "Saldo awal",
  SALES: "Penerimaan penjualan",
  INCOME: "Pemasukan lain",
  EXPENSE: "Pengeluaran",
  CAPITAL: "Modal pemilik",
  WITHDRAWAL: "Penarikan pemilik",
  LOAN: "Penerimaan pinjaman",
  REPAYMENT: "Pembayaran pinjaman",
  TRANSFER: "Transfer internal",
  FEE: "Biaya pembayaran",
  SETTLEMENT: "Pencairan dana",
  REVERSAL: "Pembalikan",
  REFUND: "Refund pembayaran",
};
export const financialAmount = z.number().int().positive().max(2_000_000_000);
export const transactionSchema = z
  .object({
    classification: z.enum(classifications),
    accountId: z.string().uuid(),
    targetAccountId: z.string().uuid().optional(),
    amount: financialAmount,
    fee: z.number().int().min(0).max(2_000_000_000).default(0),
    categoryId: z.string().uuid().optional(),
    effectiveAt: z.string().datetime({ offset: true }),
    description: z.string().trim().min(1).max(500),
    reference: z.string().trim().max(100).default(""),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (
      ["TRANSFER", "SETTLEMENT"].includes(v.classification) &&
      (!v.targetAccountId || v.targetAccountId === v.accountId)
    )
      ctx.addIssue({ code: "custom", message: "Pilih dua akun berbeda" });
    if (
      !["TRANSFER", "SETTLEMENT"].includes(v.classification) &&
      v.targetAccountId
    )
      ctx.addIssue({
        code: "custom",
        message: "Akun tujuan hanya untuk transfer atau pencairan",
      });
    if (v.fee >= v.amount || (v.fee && v.classification !== "SETTLEMENT"))
      ctx.addIssue({
        code: "custom",
        message: "Biaya hanya untuk pencairan dan harus kurang dari nominal",
      });
  });
export type FinancialInput = z.infer<typeof transactionSchema>;
export interface FinancialAccountView {
  id: string;
  name: string;
  type: string;
  active: boolean;
  balance: number;
  systemKey: string | null;
  hasEntries: boolean;
  hasMappings: boolean;
}
export interface JournalView {
  id: string;
  classification: string;
  description: string;
  reference: string;
  effectiveAt: string;
  source: string;
  complete?: boolean;
  paymentId?: string;
  reversalOfId: string | null;
  reversals: { id: string }[];
  category: { name: string } | null;
  entries: {
    amount: number;
    account: { id: string; name: string; type: string };
  }[];
}
export interface FinanceSummary {
  accounts: FinancialAccountView[];
  available: number;
  pending: number;
  opening: number;
  openingPosted: number;
  scopeMovements?: number;
  closing: number;
  inflow: number;
  outflow: number;
  net: number;
  sales: number;
  trend: { date: string; inflow: number; outflow: number }[];
}
export interface Workspace {
  outletId: string;
  role: string;
  outlet: {
    id: string;
    slug: string;
    name: string;
    organizationId: string;
    organization: Branding & { id: string; timezone: string; currency: string };
  };
}

export const registerSchema = businessSchema
  .extend({
    email: z.string().email().max(200),
    password: z.string().min(12).max(200),
    userName: z.string().trim().min(1).max(80),
  })
  .strict();

// Account type changes are guarded by ledger/mapping history in the backend.
export const accountEditSchema = accountSchema.partial({ type: true }).strict();
export const financialCategorySchema = z
  .object({ name: z.string().trim().min(1).max(100) })
  .strict();
export const resourceStatusSchema = z.object({ active: z.boolean() }).strict();
export const paymentAccountSchema = z
  .object({
    method: z.enum(paymentMethods),
    accountId: z.string().uuid().nullable(),
  })
  .strict();
export const paymentAccountTypes = (
  method: PaymentMethod,
): readonly string[] =>
  method === "CASH"
    ? ["CASH"]
    : method === "TRANSFER_MANUAL"
      ? ["BANK", "WALLET", "CLEARING"]
      : ["CLEARING"];
export interface FinanceCategoryView {
  id: string;
  name: string;
  active: boolean;
}
export interface PaymentAccountConfig {
  method: PaymentMethod;
  accountId: string | null;
  effectiveAccountId: string | null;
  accountName: string;
  enabled: boolean;
}
